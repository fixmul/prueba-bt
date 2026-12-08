// Reconoce y traduce en un hilo aparte, para que la pantalla no se quede parada. Nada sale del teléfono:
// de fuera solo se descargan la librería (jsdelivr) y los modelos (Hugging Face).
import { env, pipeline } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
import { cleanLines } from './subtitulos-logica.js?v=1';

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
    if (stage) times[stage] = (now - since) / 1000;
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
    step('escuchar');
    const heard = await listen(audio, { return_timestamps: true, chunk_length_s: 30, stride_length_s: 5 });
    await listen.dispose(); // se libera antes de cargar el traductor, para no llenar la memoria
    const lines = cleanLines(heard.chunks, offset);
    self.postMessage({ type: 'lines', lines });
    step('descargar la traducción');
    const translate = await load('translation', TRANSLATE);
    step('traducir');
    for (let i = 0; i < lines.length; i += 1) {
      const [result] = await translate(lines[i].text);
      self.postMessage({ type: 'translated', index: i, text: result.translation_text });
    }
    await translate.dispose();
    step('');
    self.postMessage({ type: 'done', times });
  } catch (error) {
    self.postMessage({ type: 'error', stage, message: String(error?.message ?? error) });
  }
};
