// La pantalla de la prueba de subtítulos.
import { lineAt } from './subtitulos-logica.js?v=2';

const $ = id => document.getElementById(id);
const clock = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const status = message => { $('status').textContent = message; };
const CRASH = 'subtitulos-paso'; // si la página se cierra a medias, aquí queda en qué paso iba
const remember = value => { try { value ? localStorage.setItem(CRASH, value) : localStorage.removeItem(CRASH); } catch { /* sin guardado */ } };

let file = null;
let url = null;
let lines = [];
let report = {};
let worker = null;

try {
  const stuck = localStorage.getItem(CRASH);
  if (stuck) {
    $('crashed').textContent = `La última vez la página se cerró en este paso: ${stuck}. Díselo a Claude.`;
    $('crashed').hidden = false;
    remember('');
  }
} catch { /* sin guardado */ }

$('file').addEventListener('change', () => {
  file = $('file').files[0] ?? null;
  if (!file) return;
  worker?.terminate();
  if (url) URL.revokeObjectURL(url);
  url = URL.createObjectURL(file);
  $('video').src = url;
  $('screen').hidden = false;
  $('fileText').textContent = 'Elegir otro vídeo';
  $('go').disabled = false;
  $('result').hidden = true;
  lines = [];
  status('Avanza hasta donde hablen y pulsa «Preparar subtítulos».');
});

// El sonido del trozo elegido, en un solo canal y a 16 000 muestras por segundo, que es lo que pide el modelo.
async function readSound(start, seconds) {
  if (file.size > 400e6) throw new Error('el vídeo es demasiado grande para esta prueba');
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const context = new Offline(1, 1, 16000);
  const audio = await context.decodeAudioData(await file.arrayBuffer())
    .catch(() => { throw new Error('no se puede leer el sonido de este vídeo'); });
  const from = Math.floor(Math.min(start, Math.max(0, audio.duration - 1)) * audio.sampleRate);
  const length = Math.min(audio.length - from, Math.floor(seconds * audio.sampleRate));
  const mono = new Float32Array(length);
  for (let channel = 0; channel < audio.numberOfChannels; channel += 1) {
    const data = audio.getChannelData(channel);
    for (let i = 0; i < length; i += 1) mono[i] += data[from + i] / audio.numberOfChannels;
  }
  return { mono, offset: from / audio.sampleRate, seconds: length / audio.sampleRate };
}

function showLines() {
  $('lines').replaceChildren(...lines.map(line => {
    const item = document.createElement('li');
    const english = document.createElement('small');
    english.textContent = `${clock(line.start)} · ${line.text}`;
    item.append(english, line.spanish ?? '…');
    return item;
  }));
}

function showCaption() {
  const line = lineAt(lines, $('video').currentTime);
  const text = line?.spanish ?? '';
  if ($('caption').textContent === text) return;
  const span = document.createElement('span');
  span.textContent = text;
  $('caption').replaceChildren(...(text ? [span] : []));
}
setInterval(showCaption, 150);

function finish(message) {
  remember('');
  worker?.terminate();
  worker = null;
  $('go').disabled = false;
  $('bar').hidden = true;
  $('result').hidden = false;
  status(message);
}

const downloads = new Map();

function receive({ data }) {
  if (data.type === 'stage') {
    report.stage = data.stage;
    remember(data.stage);
    $('bar').removeAttribute('value'); // sin porcentaje: está trabajando
    status(`Paso: ${data.stage}…`);
  } else if (data.type === 'download') {
    downloads.set(data.file, [data.loaded, data.total]);
    const [loaded, total] = [...downloads.values()].reduce((sum, [a, b]) => [sum[0] + a, sum[1] + b], [0, 0]);
    report.downloaded = loaded;
    if (total) $('bar').value = loaded / total;
    status(`Paso: ${report.stage}… ${Math.round(loaded / 1e6)} MB`);
  } else if (data.type === 'lines') {
    lines = data.lines;
    report.lines = lines.length;
    $('result').hidden = false;
    showLines();
  } else if (data.type === 'translated') {
    lines[data.index].spanish = data.text;
    status(`Paso: traducir… ${data.index + 1} de ${lines.length}`);
    showLines();
  } else if (data.type === 'done') {
    report.times = data.times;
    const parts = Object.entries(data.times).map(([name, seconds]) => `${name}: ${seconds.toFixed(0)} s`);
    $('times').textContent = `Analizados ${report.seconds.toFixed(0)} s de vídeo. ${parts.join('; ')}.`;
    finish(lines.length ? 'Hecho. Vuelve atrás en el vídeo y míralo con los subtítulos.' : 'Hecho, pero no ha reconocido ninguna frase en ese trozo.');
    if (lines.length) $('video').currentTime = report.start;
  } else if (data.type === 'error') {
    report.error = `${data.stage}: ${data.message}`;
    $('times').textContent = `Ha fallado en el paso «${data.stage}»: ${data.message}`;
    finish('No se pudo terminar. Copia el informe y pásaselo a Claude.');
  }
}

$('go').addEventListener('click', async () => {
  $('go').disabled = true;
  $('video').pause();
  lines = [];
  downloads.clear();
  showLines();
  $('times').textContent = '';
  $('result').hidden = true;
  $('bar').hidden = false;
  $('bar').removeAttribute('value');
  report = { quality: $('quality').value, megabytes: Math.round(file.size / 1e6) };
  try {
    report.stage = 'leer el sonido';
    remember(report.stage);
    status('Paso: leer el sonido…');
    const started = performance.now();
    const sound = await readSound($('video').currentTime, Number($('seconds').value));
    Object.assign(report, { start: sound.offset, seconds: sound.seconds, readSound: (performance.now() - started) / 1000 });
    worker = new Worker('./subtitulos-worker.js?v=2', { type: 'module' });
    worker.onmessage = receive;
    worker.onerror = event => receive({ data: { type: 'error', stage: report.stage, message: event.message || 'el navegador no pudo cargar la librería' } });
    worker.postMessage({ audio: sound.mono, offset: sound.offset, quality: report.quality }, [sound.mono.buffer]);
  } catch (error) {
    receive({ data: { type: 'error', stage: report.stage, message: error.message } });
  }
});

$('copy').addEventListener('click', async () => {
  const text = JSON.stringify({ ...report, gpu: Boolean(navigator.gpu), agent: navigator.userAgent }, null, 1);
  try {
    await navigator.clipboard.writeText(text);
    status('Informe copiado.');
  } catch {
    status(text); // sin permiso para copiar: se muestra para copiarlo a mano
  }
});
