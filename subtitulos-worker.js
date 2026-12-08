// Reconoce y traduce en un hilo aparte, para que la pantalla no se quede parada. Nada sale del teléfono:
// de fuera solo se descargan la librería (jsdelivr) y los modelos (Hugging Face).
import { env, pipeline } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
import { cleanLines, pieces } from './subtitulos-logica.js?v=4';

env.allowLocalModels = false;

const LISTEN = { rapido: 'onnx-community/whisper-tiny.en', mejor: 'onnx-community/whisper-base.en' };
const TRANSLATE = 'Xenova/opus-mt-en-es';

self.onmessage = async ({ data }) => {
  const { audio, offset, quality } = data;
  const times = {};
  let stage = '';
  let since = performance.now();
  // Cierra la medida de la etapa anterior y empieza la siguiente.
  const step = name => {
    const now = performance.now();
    if (stage) times[stage] = (times[stage] ?? 0) + (now - since) / 1000; // cada paso se repite en cada trozo
    stage = name;
    since = now;
    if (name) self.postMessage({ type: 'stage', stage: name });
  };
  const load = (task, model) => pipeline(task, model, {
    dtype: 'q8',
    progress_callback: p => {
      if (p.status === 'progress') self.postMessage({ type: 'download', file: `${p.name}/${p.file}`, loaded: p.loaded, total: p.total });
    },
  });
  try {
    step('descargar el reconocimiento');
    const listen = await load('automatic-speech-recognition', LISTEN[quality]);
    const cuts = pieces(audio, 16000);
    let translate = null;
    let sent = 0;
    for (const [number, [from, to]] of cuts.entries()) {
      step('escuchar');
      const heard = await listen(audio.subarray(from, to), { return_timestamps: true, chunk_length_s: 30, stride_length_s: 5 });
      // Con un solo trozo se libera antes de cargar el traductor, para no llenar la memoria. Con varios hacen falta los dos.
      if (cuts.length === 1) await listen.dispose();
      const lines = cleanLines(heard.chunks, offset + from / 16000);
      self.postMessage({ type: 'lines', lines });
      if (!translate) {
        step('descargar la traducción');
        translate = await load('translation', TRANSLATE);
      }
      step('traducir');
      for (const line of lines) {
        const [result] = await translate(line.text);
        self.postMessage({ type: 'translated', index: sent, text: result.translation_text });
        sent += 1;
      }
      self.postMessage({ type: 'piece', done: number + 1, total: cuts.length, until: offset + to / 16000 });
    }
    if (cuts.length > 1) await listen.dispose();
    await translate.dispose();
    step('');
    self.postMessage({ type: 'done', times });
  } catch (error) {
    self.postMessage({ type: 'error', stage, message: String(error?.message ?? error) });
  }
};
