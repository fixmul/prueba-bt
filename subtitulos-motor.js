// Los subtítulos en castellano dentro de la app: lee el sonido del vídeo guardado, pide al hilo aparte que
// reconozca y traduzca, y va poniendo las frases como pista del propio vídeo (así salen también a pantalla
// completa). No toca la pantalla: avisa con onChange({ busy, message, progress, step }).

const clock = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

// Todo el sonido, en un solo canal y a 16 000 muestras por segundo, que es lo que pide el modelo.
async function readSpeech(file) {
  if (file.size > 400e6) throw new Error('el vídeo es demasiado grande');
  const Offline = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  const context = new Offline(1, 1, 16000);
  const audio = await context.decodeAudioData(await file.arrayBuffer())
    .catch(() => { throw new Error('no se puede leer el sonido de este vídeo'); });
  const mono = new Float32Array(audio.length);
  for (let channel = 0; channel < audio.numberOfChannels; channel += 1) {
    const data = audio.getChannelData(channel);
    for (let i = 0; i < mono.length; i += 1) mono[i] += data[i] / audio.numberOfChannels;
  }
  return { mono, seconds: audio.duration };
}

export function createSubtitles({
  onChange,
  readSound = readSpeech,
  makeWorker = () => new Worker('./subtitulos-worker.js?v=4', { type: 'module' }),
  Cue = globalThis.VTTCue,
}) {
  let job = null; // lo que se está preparando: { worker, track, lines, ... }

  // Cierra el trabajo actual: el hilo se termina para devolver la memoria de los modelos.
  function end(message) {
    job?.worker?.terminate();
    job = null;
    onChange({ busy: false, message, progress: null, step: '' });
  }
  const fail = (step, reason) => end(`No se pudieron preparar los subtítulos (al ${step}): ${reason}.`);

  function receive(current, data) {
    if (job !== current) return; // un aviso atrasado de algo que ya se paró
    const tell = message => onChange({
      busy: true, message, step: current.step,
      progress: current.piece ? current.piece.done / current.piece.total : null,
    });
    const ready = () => (current.piece ? ` Listo hasta el ${clock(current.piece.until)} de ${clock(current.seconds)}.` : '');
    if (data.type === 'stage') {
      current.step = data.stage;
      tell(`Preparando subtítulos: ${data.stage}…${ready()}`);
    } else if (data.type === 'download') {
      current.downloads.set(data.file, data.loaded);
      const loaded = [...current.downloads.values()].reduce((sum, bytes) => sum + bytes, 0);
      tell(`Preparando subtítulos: ${current.step}… ${Math.round(loaded / 1e6)} MB.${ready()}`);
    } else if (data.type === 'lines') {
      current.lines.push(...data.lines);
    } else if (data.type === 'translated') {
      const line = current.lines[data.index];
      current.track.addCue(new Cue(line.start, line.end, data.text));
    } else if (data.type === 'piece') {
      current.piece = data;
      tell(`Preparando subtítulos.${ready()}`);
    } else if (data.type === 'done') {
      end(current.lines.length ? 'Subtítulos listos.' : 'No se ha reconocido ninguna frase en inglés.');
    } else if (data.type === 'error') {
      fail(data.stage, data.message);
    }
  }

  return {
    busy: () => job !== null,
    cancel() {
      if (!job) return;
      if (job.worker) return end('Subtítulos parados.');
      // La lectura del archivo no se puede cortar: se sigue «ocupado» hasta que suelte la memoria.
      job.cancelled = true;
      onChange({ busy: true, message: 'Parando los subtítulos…', progress: null, step: '' });
    },
    async start(video) {
      if (job) return;
      // Leer el sonido de un vídeo muy largo no cabe en la memoria del móvil.
      if (video.duration > 40 * 60) return end('No se pueden preparar subtítulos de vídeos de más de 40 minutos.');
      video.captions ??= video.addTextTrack('subtitles', 'Castellano', 'es');
      const track = video.captions;
      track.mode = 'showing';
      for (const cue of [...(track.cues ?? [])]) track.removeCue(cue);
      const current = { worker: null, track, lines: [], downloads: new Map(), step: 'leer el sonido', piece: null, seconds: 0 };
      job = current;
      onChange({ busy: true, message: 'Preparando subtítulos: leer el sonido…', progress: null, step: current.step });
      try {
        const sound = await readSound(video.sourceFile);
        if (current.cancelled) return end('Subtítulos parados.');
        current.seconds = sound.seconds;
        current.worker = makeWorker();
        current.worker.onmessage = ({ data }) => receive(current, data);
        current.worker.onerror = event => receive(current, {
          type: 'error', stage: current.step, message: event.message || 'el navegador no pudo cargar la librería',
        });
        current.worker.postMessage({ audio: sound.mono, offset: 0, quality: 'rapido' }, [sound.mono.buffer]);
      } catch (error) {
        if (current.cancelled) end('Subtítulos parados.'); else fail(current.step, error.message);
      }
    },
  };
}
