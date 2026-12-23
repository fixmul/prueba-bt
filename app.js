// La pantalla. Todo lo que no necesita la pantalla está en mirage.js, con sus pruebas.
import {
  buildSession, createController, createDirection, createImageReader, createSmoother, customSession, DEFAULT_LIMITS,
  formatBytes, formatRhythm, FRAME, parseRhythm, presets, profile, readLibrary, removeRhythm, saveRhythm, sessions,
  shapeStep, soundEnvelope, soundLevel, soundRms, surprise, timeline, toggleFavorite, videoSource,
  deviceState, IDLE_STATE, recording,
} from './mirage.js?v=20';
import { createRotor } from './rotor.js?v=20';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const uuid = short => `0000${short}-0000-1000-8000-00805f9b34fb`;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const clock = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

// Lo que se recuerda en el iPhone: ajustes, ritmos propios y favoritos. Nunca el registro ni los vídeos.
function load(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function store(key, value) {
  try { localStorage.setItem(key, value); } catch { /* sin guardado */ }
}
function loadObject(key) {
  try { return JSON.parse(load(key) ?? '{}') ?? {}; } catch { return {}; }
}

const PULSES = [0, 900, 500, 250]; // «succiona y suelta» y «vibración a golpes»: seguido, lento, medio y rápido (ms de cada mitad)
const PULSE_NAMES = ['no', 'lento', 'medio', 'rápido'];
const settings = {
  version: 2, source: 'video-image', imageSensitivity: 3, soundSensitivity: 5, changes: 'compas', autoFollow: false,
  minutes: 10, lead: 0.6, invert: false, pulse: 0, throb: 0, limits: { ...DEFAULT_LIMITS },
};
{
  const saved = loadObject('settings');
  for (const key of ['source', 'changes']) if (typeof saved[key] === 'string') settings[key] = saved[key];
  // Lo guardado antes de «Compás» con «Normal» pasa a Compás una vez; si luego se elige otra cosa, se respeta.
  if (saved.version !== 2 && saved.changes === 'normales') settings.changes = 'compas';
  for (const key of ['imageSensitivity', 'soundSensitivity', 'minutes', 'lead']) if (Number.isFinite(saved[key])) settings[key] = saved[key];
  settings.invert = saved.invert === true;
  for (const key of ['pulse', 'throb']) if (PULSES.includes(saved[key])) settings[key] = saved[key];
  settings.autoFollow = saved.autoFollow === true;
  for (const key of Object.keys(DEFAULT_LIMITS)) if (Number.isFinite(saved.limits?.[key])) settings.limits[key] = saved.limits[key];
}
const saveSettings = () => store('settings', JSON.stringify(settings));
let library = readLibrary(load('library'));
const saveLibrary = next => { library = next; store('library', JSON.stringify(library)); };

// ───── Registro: vive solo en memoria ─────
const logEntries = [];
const logCounts = { tx: 0, rx: 0 };
const arrows = { tx: '→', rx: '←', info: ' ', note: '✎' };
let logPending = false;
const stamp = date => `${date.toLocaleTimeString('es-ES', { hour12: false })}.${String(date.getMilliseconds()).padStart(3, '0')}`;
const lineText = entry => `${stamp(entry.time)} ${arrows[entry.kind]} ${entry.text}`;
const visibleEntries = () => logEntries.filter(entry => !$('onlyRx').checked || entry.kind !== 'tx');
const logOpen = () => !$('panel-settings').hidden && $('logDetails').open;

function addLog(kind, text) {
  logEntries.push({ time: new Date(), kind, text });
  if (kind === 'tx' || kind === 'rx') logCounts[kind] += 1;
  if (logEntries.length > 1000) {
    // Los envíos son los que más abundan: se descartan antes que lo que contesta el aparato.
    const index = logEntries.findIndex(entry => entry.kind === 'tx');
    logEntries.splice(index === -1 ? 0 : index, 1);
  }
  if (logOpen() && !logPending) {
    logPending = true;
    setTimeout(() => { logPending = false; renderLog(); }, 50);
  }
}
const log = message => addLog('info', message);

function renderLog() {
  const box = $('log');
  const atEnd = box.scrollTop + box.clientHeight >= box.scrollHeight - 24;
  const rows = visibleEntries().slice(-400).map(entry => el('div', { className: entry.kind, textContent: lineText(entry) }));
  if (!rows.length) rows.push(el('div', { className: 'tx', textContent: 'Sin datos. Aparecen al conectar el aparato.' }));
  box.replaceChildren(...rows);
  if (atEnd) box.scrollTop = box.scrollHeight;
  $('logCount').textContent = `Enviado: ${logCounts.tx}. Recibido: ${logCounts.rx}.`;
}

function clearLog() {
  logEntries.length = 0;
  logCounts.tx = 0;
  logCounts.rx = 0;
  renderLog();
}

async function copyLog() {
  const text = visibleEntries().map(lineText).join('\n');
  if (!text) return status('No hay nada que copiar.');
  try {
    await navigator.clipboard.writeText(text);
    status('Registro copiado.');
  } catch {
    // Sin permiso para copiar solo: se deja el texto seleccionado para copiarlo con el menú.
    const range = document.createRange();
    range.selectNodeContents($('log'));
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    status('No se pudo copiar solo: el texto está seleccionado, cópialo con el menú.');
  }
}

const status = message => { $('status').textContent = message; };
function say(message) { status(message); log(message); }

function run(action) {
  return async (...args) => {
    try {
      await action(...args);
    } catch (error) {
      say(`Error: ${error.message}. Si el aparato sigue en marcha, apágalo con su botón.`);
    }
  };
}
const on = (id, type, action) => $(id).addEventListener(type, run(action));

// ───── Estado ─────
let controller = null;
let device = null; // el último elegido, para reconectar sin volver a buscarlo
let activity = null; // lo que está en marcha: ritmo, sesión o seguimiento
let startToken = 0;
let wakeLock = null;
let ticker = null;
const live = { intensity: 1, suction: null, calmUntil: 0, boost: false };
const manualState = { side: 'left', suction: 0, mode: 0 };

const calm = () => Date.now() < live.calmUntil;
const shape = step => shapeStep(step, {
  intensity: live.intensity * (calm() ? 0.4 : 1), suction: live.suction, limits: settings.limits, boost: live.boost,
});

// ───── Dibujo del movimiento ─────
function strip(container, bars) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${bars.length} 40`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  const rect = (kind, x, y, width, height) => {
    const node = document.createElementNS(NS, 'rect');
    for (const [name, value] of Object.entries({ class: kind, x, y, width, height })) node.setAttribute(name, value);
    svg.append(node);
  };
  rect('axis', 0, 19.6, bars.length, 0.8);
  bars.forEach((bar, i) => {
    if (bar.left > 0) rect('l', i + 0.1, 20 - bar.left * 19, 0.8, bar.left * 19);
    if (bar.right > 0) rect('r', i + 0.1, 20, 0.8, bar.right * 19);
  });
  const head = container.querySelector('.head');
  container.replaceChildren(svg, ...(head ? [head] : []));
}
const stripNode = steps => {
  const node = el('div', { className: 'strip' });
  strip(node, profile(steps, 48));
  return node;
};

// ───── El aparato en pantalla ─────
let sentState = IDLE_STATE; // lo último que se le ha mandado hacer
const rotor = createRotor();
const stageOpen = () => $('dock').classList.contains('open');

function showDevice(next) {
  sentState = next;
  rotor.set(next);
  const { turn, speed, vibration, suction, mode } = next;
  $('outSpin').textContent = mode ? `M${mode}` : turn === 'right' ? 'fijo' : String(turn ? speed : 0);
  $('outSpin').className = turn === 'right' ? 'right' : '';
  $('outSpin').previousElementSibling.textContent = mode ? 'Modo' : turn === 'right' ? 'Giro derecha' : turn ? 'Giro izquierda' : 'Giro';
  $('outVib').textContent = vibration;
  $('outSuc').textContent = suction;
}

function openStage() {
  if (!activity || stageOpen()) return;
  $('dock').classList.add('open');
  rotor.redraw();
}
const closeStage = () => $('dock').classList.remove('open');

rotor.attach($('miniRotor'));
rotor.attach($('padRotor'));
rotor.attach($('stageRotor'), () => (activity?.type === 'session' ? clamp(activity.elapsed / activity.total, 0, 1) : null));

// ───── Conexión ─────
async function connect() {
  if (!navigator.bluetooth) return say('Este navegador no permite Bluetooth. En el iPhone, abre esta página con Bluefy.');
  clearLog(); // cada conexión empieza con el registro vacío
  if (!device) {
    status('Elige el aparato en la lista…');
    device = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: [uuid('ffa0')] });
    device.addEventListener('gattserverdisconnected', lost);
  }
  status('Conectando…');
  $('connect').disabled = true;
  try {
    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(uuid('ffa0'));
    const control = await service.getCharacteristic(uuid('ffa1'));
    try {
      const notifications = await service.getCharacteristic(uuid('ffa2'));
      notifications.addEventListener('characteristicvaluechanged', received);
      await notifications.startNotifications();
    } catch (error) {
      log(`Sin respuestas del aparato: ${error.message}`);
    }
    controller = createController(async (bytes, beat) => {
      // Tras perder la conexión no se apunta nada; los golpes del «succiona y suelta» llenarían el registro.
      if (controller && !beat) addLog('tx', formatBytes(bytes));
      if (control.properties?.writeWithoutResponse && control.writeValueWithoutResponse) {
        await control.writeValueWithoutResponse(bytes);
      } else {
        await control.writeValue(bytes);
      }
      if (controller) showDevice(deviceState(sentState, bytes));
    });
    controller.setPulse(settings.pulse);
    controller.setThrob(settings.throb);
    say(`Conectado a ${device.name || 'el aparato'}.`);
  } catch (error) {
    // Si no se deja reconectar, la próxima vez se vuelve a buscar en la lista.
    device.removeEventListener('gattserverdisconnected', lost);
    device = null;
    say(`No se pudo conectar (${error.message}). Pulsa Conectar otra vez.`);
  } finally {
    refresh();
  }
}

function received(event) {
  const view = event.target.value;
  addLog('rx', formatBytes(new Uint8Array(view.buffer, view.byteOffset, view.byteLength)));
}

function lost() {
  controller?.stop().catch(() => {});
  controller = null;
  finish();
  const saved = resetManual();
  showDevice(IDLE_STATE);
  refresh();
  clearLog(); // al desconectar se borra
  say(['Se perdió la conexión. Si sigue en marcha, apágalo con su botón. Pulsa Reconectar.', saved].join(' ').trim());
}

// ───── Lo que está en marcha ─────
function resetLive() {
  Object.assign(live, { intensity: 1, suction: null, calmUntil: 0, boost: false });
  boostPointer = null;
  $('boost').setAttribute('aria-pressed', 'false');
}

// Quita la actividad de la pantalla. No envía nada al aparato.
function finish() {
  startToken += 1; // lo que aún se estuviera preparando ya no arranca
  const ended = activity;
  activity = null;
  clearInterval(ticker);
  ticker = null;
  ended?.close?.();
  wakeLock?.release().catch(() => {});
  wakeLock = null;
  resetLive();
  $('level').style.width = '0';
  closeStage();
  // Si el vídeo sigue en marcha, la barra vuelve a moverse sola.
  const video = localVideo();
  if (ended?.type === 'follow' && video && !video.paused) startMonitor(video);
}

async function stopEverything(message) {
  finish();
  padPointer = null; // el dedo que siga en el mando táctil ya no manda nada
  const saved = resetManual();
  const current = controller;
  refresh();
  if (!current) return;
  await current.stop();
  const text = [message, saved].filter(Boolean).join(' ');
  if (text) say(text);
}

// Pone en marcha una actividad, parando antes la que hubiera. «play» no vuelve hasta que termine.
async function startActivity(next, play) {
  if (!controller) return say('Conecta primero el aparato.');
  const stopping = stopEverything();
  const token = startToken;
  await stopping;
  if (token !== startToken || !controller) return;
  stopMonitor();
  activity = next;
  Object.assign(next, { elapsed: 0, ran: 0, paused: false });
  startTicker();
  drawLiveStrip();
  status(`En marcha: ${next.title}.`);
  refresh();
  // Para que la pantalla no se apague, si el navegador lo permite.
  navigator.wakeLock?.request('screen').then(
    lock => { if (activity === next) wakeLock = lock; else lock.release(); }, () => {});
  try {
    await play(controller, next);
  } catch (error) {
    if (activity !== next) return;
    finish();
    refresh();
    throw error;
  }
  if (activity !== next) return; // ya la paró otro botón
  finish();
  refresh();
  say(next.done ?? 'Terminado. Todo parado.');
}

// Un programa es un ritmo (se repite) o una sesión (una vez, por fases).
function playProgram({ id, type, title, steps, phases, total, nextSteps }) {
  const program = { id, type, title, steps, phases, total, ...timeline(steps), done: 'Sesión terminada. Todo parado.' };
  return startActivity(program, async (device_, current) => {
    let rounds = 0;
    await device_.run(() => {
      if (rounds++ > 0) {
        if (type === 'session') return [];
        current.steps = nextSteps?.() ?? current.steps; // ritmo editado o sorpresa nueva
        Object.assign(current, timeline(current.steps));
        drawLiveStrip();
      }
      return current.steps;
    }, {
      shape,
      onStep: number => {
        current.elapsed = current.starts[number - 1];
        current.suction = current.steps[number - 1].suction ?? current.suction ?? 0; // sin «s», sigue la anterior
        showLive();
      },
    });
  });
}

function startTicker() {
  let last = Date.now();
  ticker = setInterval(() => {
    const now = Date.now();
    if (activity && !activity.paused) {
      activity.elapsed += (now - last) / 1000;
      activity.ran += (now - last) / 1000;
    }
    last = now;
    if (live.calmUntil && !calm()) { live.calmUntil = 0; controller?.refresh(); }
    showLive();
  }, 250);
}

function drawLiveStrip() {
  if (!activity) return;
  if (!$('liveStrip').querySelector('.head')) $('liveStrip').append(el('div', { className: 'head' }));
  const follow = activity.type === 'follow';
  $('liveStrip').querySelector('.head').hidden = follow;
  strip($('liveStrip'), follow ? activity.history : profile(activity.steps, 96));
}

function currentPhase() {
  if (activity?.type !== 'session') return -1;
  const index = activity.phases.findIndex(phase => activity.elapsed < phase.end - 0.05);
  return index === -1 ? activity.phases.length - 1 : index;
}

function showLive() {
  if (!activity) return;
  const phase = currentPhase();
  const parts = [activity.title];
  if (phase >= 0 && activity.phases.length > 1) parts.push(activity.phases[phase].name);
  $('liveTitle').textContent = (activity.paused ? 'En pausa: ' : '') + parts.join(', ');
  $('liveTime').textContent = activity.type === 'session'
    ? `quedan ${clock(Math.max(0, Math.ceil(activity.total - activity.elapsed)))}`
    : clock(activity.ran);
  const head = $('liveStrip').querySelector('.head');
  if (head && activity.length) head.style.left = `${clamp(activity.elapsed / activity.length, 0, 1) * 100}%`;
  const left = Math.ceil((live.calmUntil - Date.now()) / 1000);
  $('calm').textContent = calm() ? `Calma ${left} s` : 'Calma';
  $('boost').setAttribute('aria-pressed', String(live.boost));
  $('intensity').textContent = `${Math.round(live.intensity * 100)} %`;
  $('liveSuction').textContent = live.suction === null ? 'Succión auto' : `Succión ${live.suction}`;
  if (stageOpen()) rotor.redraw(); // el anillo de avance
}

function setPaused(paused) {
  if (!activity || !controller) return;
  activity.paused = paused;
  if (paused) controller.pause(); else controller.resume();
  status(paused ? 'En pausa. El aparato está parado.' : `En marcha: ${activity.title}.`);
  refresh();
}

function togglePause() {
  const video = activity?.usesVideo ? localVideo() : null;
  if (!video) return setPaused(!activity?.paused);
  // Siguiendo un vídeo, la pausa es la del vídeo: así van siempre juntos.
  if (activity.paused) return video.play();
  video.pause();
}

function nudge(delta) {
  live.intensity = clamp(Math.round((live.intensity + delta) * 10) / 10, 0.5, 1.5);
  controller?.refresh();
  showLive();
}

// «A tope»: dura lo que dure el dedo en el botón.
let boostPointer = null;
function setBoost(on) {
  if (live.boost === on) return;
  live.boost = on;
  controller?.refresh();
  showLive();
}

// «Succionar y soltar» (pulse) y «Vibración a golpes» (throb): se cambian en «A mano» y abajo.
function showBeats() {
  for (const [id, name, key] of [['livePulse', 'Soltar', 'pulse'], ['liveThrob', 'Golpes', 'throb']]) {
    press(key, settings[key]);
    $(id).textContent = `${name}: ${PULSE_NAMES[PULSES.indexOf(settings[key])]}`;
    $(id).setAttribute('aria-pressed', String(settings[key] > 0));
  }
}
function setBeat(key, ms) {
  settings[key] = ms;
  saveSettings();
  showBeats();
  return key === 'pulse' ? controller?.setPulse(ms) : controller?.setThrob(ms);
}
const nextBeat = key => setBeat(key, PULSES[(PULSES.indexOf(settings[key]) + 1) % PULSES.length]);

function nudgeSuction(delta) {
  const now = live.suction ?? activity?.suction ?? 0;
  const next = now + delta;
  // Por debajo de 0 se vuelve a lo que diga el programa.
  live.suction = next < 0 ? null : Math.min(settings.limits.suction, next);
  controller?.refresh();
  showLive();
}

// ───── Seguir vídeo, sonido o micrófono ─────
const localVideo = () => $('screen').querySelector('video[data-local]');
const remoteVideo = () => $('screen').firstElementChild && !localVideo();
// Con un vídeo de una web solo se puede escuchar por el micrófono.
const source = () => (remoteVideo() ? 'mic' : settings.source);
const wantsImage = from => from === 'image' || from === 'video-image';
const wantsSound = from => from !== 'image';

const frameCanvas = ([width, height]) => ({
  width, height, context: el('canvas', { width, height }).getContext('2d', { willReadFrequently: true }),
});

// Mira las imágenes del vídeo que dé «pick()» (el que se ve, o su copia adelantada): cuánto se mueve la
// imagen (sample) y hacia dónde (vertical, tras cada sample).
function imageSampler(pick) {
  const small = frameCanvas(FRAME.small);
  const large = frameCanvas(FRAME.large);
  const reader = createImageReader(() => settings.imageSensitivity);
  const grab = (frame, video) => {
    frame.context.drawImage(video, 0, 0, frame.width, frame.height);
    return frame.context.getImageData(0, 0, frame.width, frame.height).data;
  };
  let from = null;
  let level = 0;
  const sampler = {
    vertical: 0,
    sample() {
      const video = pick();
      if (video !== from) { reader.reset(); from = video; } // otra imagen de origen: no se compara con la anterior
      if (video.seeking || video.readyState < 2) { sampler.vertical = 0; return level; } // imagen parada: sin sentido
      const read = reader.read(grab(small, video), grab(large, video));
      sampler.vertical = read.vertical;
      level = read.level;
      return level;
    },
  };
  return sampler;
}

// Una copia del vídeo, sin sonido y unas décimas por delante: así se mira lo que está a punto de verse,
// y el aparato llega a la vez que la escena. Si no arranca, se sigue con el vídeo que se ve.
// Hay que crearla y arrancarla (start) al pulsar Seguir: el navegador no deja arrancar vídeos por su cuenta.
function aheadVideo(main) {
  const copy = el('video', { src: main.currentSrc || main.src, muted: true, playsInline: true, preload: 'auto', loop: true });
  copy.muted = true;
  copy.setAttribute('aria-hidden', 'true');
  copy.tabIndex = -1;
  Object.assign(copy.style, { position: 'fixed', left: '0', top: '0', width: '4px', height: '4px', opacity: '0.01', pointerEvents: 'none' });
  document.body.append(copy);
  let starting = false;
  let blocked = false; // el navegador no ha dejado arrancarlo
  const start = () => {
    if (starting || blocked) return;
    starting = true;
    copy.play().then(() => { starting = false; }, error => {
      starting = false;
      if (error?.name !== 'NotAllowedError') return; // parado a propósito: se puede volver a arrancar
      blocked = true;
      log('No se pudo adelantar el vídeo: se sigue con el que se ve.');
    });
  };
  return {
    start,
    sync() {
      const wanted = settings.lead;
      if (!wanted || main.paused) { if (!copy.paused) copy.pause(); return; }
      if (!Number.isFinite(main.duration) || main.duration <= 0) return;
      if (copy.paused) start();
      if (copy.seeking) return; // una búsqueda nueva anularía la anterior y nunca llegaría
      const length = main.duration;
      const target = (main.currentTime + wanted) % length; // el vídeo se repite: tras el final viene el principio
      let drift = copy.currentTime - target;
      if (drift > length / 2) drift -= length; else if (drift < -length / 2) drift += length;
      if (Math.abs(drift) > 0.5) copy.currentTime = target;
      else copy.playbackRate = main.playbackRate * (Math.abs(drift) < 0.1 ? 1 : drift > 0 ? 0.9 : 1.1); // ajuste suave
    },
    pick: () => (settings.lead > 0 && !blocked && !copy.paused && !copy.seeking && copy.readyState >= 2 ? copy : main),
    close() { copy.pause(); copy.removeAttribute('src'); copy.load(); copy.remove(); },
  };
}

// El sonido de un vídeo guardado se lee de su archivo, aparte: si se desviara el que se oye
// (Web Audio), el iPhone podría dejar el vídeo mudo.
async function readFileSound(file) {
  if (file.size > 400e6) throw new Error('el vídeo es demasiado grande para leer su sonido');
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  // Pocas muestras por segundo: para medir el volumen sobran y ocupan mucho menos.
  const context = new Offline(1, 1, 8000);
  const data = await file.arrayBuffer();
  const audio = await context.decodeAudioData(data)
    .catch(() => { throw new Error('no se puede leer el sonido de este vídeo'); });
  return soundEnvelope(Array.from({ length: audio.numberOfChannels }, (_, i) => audio.getChannelData(i)), audio.sampleRate);
}

function soundMeter(read, close = () => {}) {
  const smooth = createSmoother();
  return { close, sample: () => smooth(soundLevel(read(), settings.soundSensitivity)) };
}

// Se mide el volumen del vídeo guardado o del micrófono. Nada se graba ni se envía.
async function soundSampler(from, video, ahead = () => 0) {
  if (from !== 'mic') {
    video.envelope ??= readFileSound(video.sourceFile); // una sola lectura por vídeo
    const volumeAt = await video.envelope;
    return soundMeter(() => volumeAt(video.currentTime + ahead())); // el sonido ya está leído entero: se mira por delante
  }
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('este navegador no permite usar el micrófono');
  const context = new (window.AudioContext || window.webkitAudioContext)();
  try {
    await context.resume();
    // Sin filtros: quitan justo las diferencias de volumen que se quieren medir.
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    const analyser = context.createAnalyser();
    analyser.fftSize = 2048;
    const node = context.createMediaStreamSource(stream);
    node.connect(analyser); // sin salida: así no se oye a sí mismo
    const bytes = new Uint8Array(analyser.fftSize);
    return soundMeter(
      () => { analyser.getByteTimeDomainData(bytes); return soundRms(bytes); },
      () => { node.disconnect(); stream.getTracks().forEach(track => track.stop()); context.close().catch(() => {}); },
    );
  } catch (error) {
    context.close().catch(() => {});
    throw error;
  }
}

const showLevel = level => { $('level').style.width = `${Math.round(level * 100)}%`; };

// Con un vídeo guardado en marcha la barra se mueve aunque el aparato no esté conectado: sirve para
// ajustar la sensibilidad antes. No se envía nada al aparato.
let monitorTimer = null;
let monitorToken = 0;
function stopMonitor() {
  monitorToken += 1;
  clearInterval(monitorTimer);
  monitorTimer = null;
  showLevel(0);
}

async function startMonitor(video) {
  stopMonitor();
  const token = monitorToken;
  const from = settings.source;
  if (from === 'mic') return; // el micrófono solo se abre al pulsar Seguir
  let image = null;
  let sound = null;
  if (wantsImage(from)) {
    try { image = imageSampler(() => video); image.sample(); } catch { image = null; }
  }
  monitorTimer = setInterval(() => {
    try { showLevel(Math.max(image?.sample() ?? 0, sound?.sample() ?? 0)); } catch { stopMonitor(); }
  }, 120);
  if (!wantsSound(from)) return;
  try {
    const ready = await soundSampler('video', video); // leer el archivo tarda un poco
    if (token === monitorToken) sound = ready;
  } catch (error) {
    log(`Indicador de sonido: ${error.message}.`);
  }
}

const FOLLOW_TITLES = { image: 'Siguiendo la imagen', video: 'Siguiendo el sonido', 'video-image': 'Siguiendo el vídeo', mic: 'Siguiendo por el micrófono' };

async function startFollow() {
  if (activity?.type === 'follow') return stopEverything('Seguimiento detenido.');
  const from = source();
  const video = localVideo();
  const usesVideo = from !== 'mic';
  if (usesVideo && !video) return say('Elige primero un vídeo guardado en el iPhone, o usa el micrófono.');
  if (usesVideo && video.paused) return say('Dale al play al vídeo y pulsa de nuevo.');

  let samplers = [];
  // La copia adelantada del vídeo, si se usa. Se crea ya, dentro del toque en Seguir.
  let ahead = null;
  if (usesVideo && wantsImage(from) && settings.lead > 0) { ahead = aheadVideo(video); ahead.start(); }
  const follow = {
    type: 'follow', title: FOLLOW_TITLES[from], usesVideo, history: Array.from({ length: 96 }, () => ({ left: 0, right: 0 })),
    close: () => { samplers.forEach(s => s.close?.()); ahead?.close(); },
  };
  try {
    await startActivity(follow, async (device_, current) => {
      status(usesVideo && wantsSound(from) ? 'Leyendo el sonido del vídeo…' : 'Preparando…');
      try {
        if (wantsImage(from)) {
          const image = imageSampler(() => ahead?.pick() ?? video);
          try { image.sample(); } catch { throw new Error('este vídeo no permite analizar sus imágenes'); }
          samplers.push(image);
        }
        if (wantsSound(from)) {
          try {
            samplers.push(await soundSampler(from === 'mic' ? 'mic' : 'video', video, () => Math.min(settings.lead, 0.3)));
          } catch (error) {
            if (from !== 'video-image') throw error;
            log(`Se sigue solo la imagen: ${error.message}.`);
          }
        }
      } catch (error) {
        const known = {
          NotAllowedError: 'No hay permiso para el micrófono. Actívalo para Bluefy en los ajustes del iPhone.',
          NotFoundError: 'No se encuentra ningún micrófono.',
        };
        current.done = known[error.name] ?? `No se pudo seguir: ${error.message}.`;
        return;
      }
      if (activity !== current) return follow.close(); // se paró mientras se preparaba
      status(`${current.title}.`);

      // Lo último que se ha visto: cuánto se mueve, hacia dónde va (arriba o abajo) y cada cuánto cambia.
      let seen = { level: 0, wants: null, period: null };
      const direction = createDirection();
      const analysis = setInterval(() => {
        try {
          if (!ahead && settings.lead > 0 && wantsImage(from) && usesVideo) ahead = aheadVideo(video);
          ahead?.sync();
          const level = Math.max(0, ...samplers.map(s => s.sample()));
          const image = samplers.find(s => 'vertical' in s);
          const { side, period } = image ? direction(image.vertical, Date.now(), level) : { side: null, period: null };
          // Arriba va con la izquierda y abajo con la derecha, salvo que se haya cambiado en los ajustes.
          const wants = side === null ? null : (side === 'up') === !settings.invert ? 'left' : 'right';
          seen = { level, wants, period };
          showLevel(level);
        } catch { run(() => stopEverything('No se pudo analizar el vídeo.'))(); }
      }, 120);
      current.close = () => { clearInterval(analysis); samplers.forEach(s => s.close?.()); ahead?.close(); };
      if (usesVideo && video.paused) setPaused(true);
      const running = device_.follow(() => seen, {
        shape,
        tick: 120, // con «Compás» el cambio de sentido se decide cada vez que se mira la imagen
        changes: () => settings.changes,
        onTick: (direction, plan) => {
          current.suction = plan.suction;
          const level = Math.min(1, (plan.speed / 140 + plan.vibration / 180) / 2);
          current.history.push({ left: direction === 'left' ? level : 0, right: direction === 'right' ? level : 0 });
          current.history.shift();
          drawLiveStrip();
        },
      });
      if (current.paused) device_.pause();
      await running;
    });
  } finally {
    if (activity !== follow) ahead?.close(); // si no llegó a arrancar (o ya acabó), no queda la copia
  }
}

// ───── Vídeo ─────
let videoUrl = null; // dirección temporal del archivo elegido

function showVideo(element, fileUrl = null) {
  stopMonitor();
  if (activity?.usesVideo) run(() => stopEverything('Vídeo cambiado: aparato parado.'))();
  if (videoUrl) URL.revokeObjectURL(videoUrl);
  videoUrl = fileUrl;
  $('screen').replaceChildren(...(element ? [element] : []));
  $('videoBox').classList.toggle('empty', !element);
  $('closeVideo').hidden = !element;
  $('fileText').textContent = element ? 'Elegir otro vídeo' : 'Elegir un vídeo del iPhone';
  refresh();
}

function player(url, file = null) {
  const video = el('video', { src: url, controls: true, loop: true, playsInline: true }); // sin playsInline el iPhone lo abre a pantalla completa
  video.addEventListener('error', () => say('Ese vídeo no se puede reproducir aquí.'));
  if (!file) return video;
  video.dataset.local = '1';
  video.sourceFile = file;
  video.addEventListener('play', run(async () => {
    if (activity?.usesVideo) return setPaused(false);
    if (activity?.type === 'follow') return;
    startMonitor(video);
    if (settings.autoFollow && controller && !activity && settings.source !== 'mic') await startFollow();
  }));
  // Pausar el vídeo pausa el aparato; al darle al play siguen los dos.
  video.addEventListener('pause', () => {
    if (activity?.usesVideo) setPaused(true); else stopMonitor();
  });
  return video;
}

function frame({ kind, url }) {
  const element = el('iframe', { title: 'Vídeo', className: kind });
  // La web de dentro no puede cambiar de página ni abrir ventanas: eso cortaría el ritmo.
  element.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
  element.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media';
  // Los reproductores para insertar exigen saber desde qué sitio se incrustan (solo el
  // dominio); a las demás webs no se les dice.
  element.referrerPolicy = kind === 'web' ? 'no-referrer' : 'strict-origin-when-cross-origin';
  element.src = url;
  return element;
}

function openLink() {
  const found = videoSource($('link').value);
  if (found.error) return say(found.error);
  if (new URL(found.url).origin === location.origin) return say('Ese enlace es de esta misma página.');
  showVideo(found.kind === 'file' ? player(found.url) : frame(found));
  say(found.kind === 'web' ? 'Si sale en blanco, esa web no permite verse dentro de otra página.' : 'Para que siga a este vídeo usa el micrófono.');
}

// ───── Sesiones ─────
const SESSION_TEXT = {
  progresiva: 'De suave a muy fuerte, sin prisa.',
  olas: 'Tres olas que suben y bajan, y remate.',
  aguante: 'Sube, afloja y vuelve a subir cada vez más.',
  intensa: 'Fuerte casi desde el principio.',
};

function renderSessions() {
  const cards = Object.entries(sessions)
    .sort(([a], [b]) => library.favorites.includes(`s:${b}`) - library.favorites.includes(`s:${a}`))
    .map(([key, { name }]) => {
      const built = buildSession(key, settings.minutes);
      return card({
        id: `s:${key}`, name, text: SESSION_TEXT[key], steps: built.steps, redraw: renderSessions,
        play: () => playProgram({ id: `s:${key}`, type: 'session', title: name, ...built }),
      });
    });
  $('sessionCards').replaceChildren(...cards);
  refresh();
}

function card({ id, name, text, steps, play, edit, redraw }) {
  const favorite = library.favorites.includes(id);
  const star = el('button', { className: 'star', textContent: favorite ? '★' : '☆', ariaLabel: `Favorito: ${name}` });
  star.setAttribute('aria-pressed', String(favorite));
  star.addEventListener('click', () => { saveLibrary(toggleFavorite(library, id)); redraw(); });
  const start = el('button', { className: 'main grow small play' });
  start.addEventListener('click', run(() => (activity?.id === id ? stopEverything('Detenido.') : play())));
  const buttons = el('div', { className: 'row' }, start);
  if (edit) {
    const change = el('button', { className: 'small', textContent: 'Editar' });
    change.addEventListener('click', edit);
    buttons.append(change);
  }
  const node = el('article', { className: 'card' },
    el('div', { className: 'title' }, el('h3', { textContent: name }), star),
    ...(text ? [el('p', { textContent: text })] : []),
    stripNode(steps), buttons);
  node.dataset.id = id;
  return node;
}

const customIds = ['customShape', 'customMinutes', 'customChanges', 'cMinSpeed', 'cMaxSpeed', 'cMinVibration',
  'cMaxVibration', 'cMinSuction', 'cMaxSuction'];
const sliderPairs = [['cMinSpeed', 'cMaxSpeed'], ['cMinVibration', 'cMaxVibration'], ['cMinSuction', 'cMaxSuction']];

function readCustom() {
  const pair = (low, high) => [Number($(low).value), Number($(high).value)];
  return {
    shape: $('customShape').value,
    minutes: Number($('customMinutes').value),
    changes: $('customChanges').value,
    speed: pair('cMinSpeed', 'cMaxSpeed'),
    vibration: pair('cMinVibration', 'cMaxVibration'),
    suction: pair('cMinSuction', 'cMaxSuction'),
    maxSpeed: settings.limits.speed,
  };
}

function showCustom() {
  for (const id of sliderPairs.flat()) $(`${id}Value`).textContent = $(id).value;
  let steady = 0;
  // Dibujo de muestra; en la forma aleatoria cada sesión sale distinta.
  strip($('customStrip'), profile(customSession(readCustom(), () => (steady = (steady + 0.618) % 1)).steps, 96));
}

function startCustom() {
  if (activity?.id === 'custom') return stopEverything('Sesión detenida.');
  return playProgram({ id: 'custom', type: 'session', title: 'A tu medida', ...customSession(readCustom()) });
}

function loadCustom() {
  const saved = loadObject('custom');
  for (const id of customIds) {
    if (saved[id] === undefined) continue;
    const before = $(id).value;
    $(id).value = saved[id];
    if ($(id).value === '') $(id).value = before; // una opción que ya no existe
  }
}

// ───── Ritmos y editor ─────
const RHYTHM_NAMES = {
  demoledor: 'Demoledor', extremo: 'Extremo', relampago: 'Relámpago', marea: 'Marea', escalada: 'Escalada',
  latido: 'Latido', izquierdas: 'Más izquierda', derechas: 'Más derecha', montana: 'Montaña rusa', olas: 'Olas',
  golpes: 'Golpes', sentidos: 'Sentidos', sorpresa: 'Sorpresa',
};

function allRhythms() {
  const builtIn = Object.entries(RHYTHM_NAMES).map(([id, name]) => ({ id, name, text: presets[id] }));
  const all = [...library.mine.map(r => ({ ...r, mine: true })), ...builtIn];
  return all.sort((a, b) => library.favorites.includes(b.id) - library.favorites.includes(a.id));
}

let surprisePreview = surprise();
function playRhythm({ id, name, text }) {
  const isSurprise = id === 'sorpresa';
  const first = parseRhythm(isSurprise ? surprisePreview : text).steps;
  return playProgram({
    id, type: 'rhythm', title: name, steps: first,
    nextSteps: isSurprise ? () => parseRhythm(surprise()).steps : null,
  });
}

function renderRhythms() {
  $('rhythmCards').replaceChildren(...allRhythms().map(rhythm => card({
    id: rhythm.id, name: rhythm.name, text: rhythm.id === 'sorpresa' ? 'Cambia en cada vuelta.' : '',
    steps: parseRhythm(rhythm.text ?? surprisePreview).steps, redraw: renderRhythms,
    play: () => playRhythm(rhythm), edit: () => openEditor(rhythm),
  })));
  refresh();
}

const editing = { id: null, steps: [], opened: 0 };
const KINDS = { left: 'Gira a la izquierda', right: 'Gira a la derecha', pause: 'Pausa del giro', mode: 'Modo del aparato' };

function openEditor(rhythm) {
  editing.opened += 1;
  editing.id = rhythm?.mine ? rhythm.id : null;
  editing.steps = parseRhythm(rhythm ? rhythm.text ?? surprisePreview : '100x3 v100 s1, der x 3 v100 s1').steps;
  $('rhythmName').value = rhythm?.mine ? rhythm.name : '';
  $('deleteRhythm').hidden = !editing.id;
  $('rhythmList').hidden = true;
  $('editor').hidden = false;
  renderSteps();
  scrollTo(0, 0);
}

function closeEditor() {
  $('editor').hidden = true;
  $('rhythmList').hidden = false;
  renderRhythms();
}

function stepsChanged({ text = true } = {}) {
  strip($('editorStrip'), profile(editing.steps, 96));
  if (text) { $('rhythm').value = formatRhythm(editing.steps); $('textError').textContent = ''; }
}

function stepSlider(label, value, min, max, step, format, change) {
  const output = el('b', { textContent: format(value) });
  const input = el('input', { type: 'range', min, max, step, value: value ?? min, ariaLabel: label });
  input.addEventListener('input', () => {
    const next = Number(input.value);
    output.textContent = format(next);
    change(next);
    stepsChanged();
  });
  return el('div', {}, el('label', { className: 'slider' }, label, output), input);
}

function renderSteps() {
  const same = value => (value === null ? 'igual que antes' : String(value));
  $('steps').replaceChildren(...editing.steps.map((step, index) => {
    const kind = step.kind === 'speed' ? 'left' : step.kind;
    const select = el('select', { className: 'grow', ariaLabel: `Paso ${index + 1}` },
      ...Object.entries(KINDS).map(([value, textContent]) => el('option', { value, textContent })));
    select.value = kind;
    select.addEventListener('change', () => {
      step.kind = select.value === 'left' ? 'speed' : select.value;
      step.value = step.kind === 'speed' ? 100 : step.kind === 'mode' ? 4 : 0;
      renderSteps();
    });
    const tool = (textContent, ariaLabel, action) => {
      const button = el('button', { textContent, ariaLabel });
      button.addEventListener('click', () => { action(); renderSteps(); });
      return button;
    };
    const rows = [el('div', { className: 'row' }, select,
      tool('↑', 'Subir paso', () => { if (index) editing.steps.splice(index - 1, 0, ...editing.steps.splice(index, 1)); }),
      tool('⧉', 'Repetir paso', () => editing.steps.splice(index + 1, 0, { ...step })),
      tool('✕', 'Quitar paso', () => { if (editing.steps.length > 1) editing.steps.splice(index, 1); }))];
    rows.push(stepSlider('Segundos', step.seconds, 0.5, Math.max(15, step.seconds), 0.1, v => `${v} s`, v => { step.seconds = v; }));
    if (step.kind === 'speed') rows.push(stepSlider('Giro', step.value, 10, 255, 5, String, v => { step.value = v; }));
    if (step.kind === 'mode') rows.push(stepSlider('Modo', step.value, 1, 7, 1, String, v => { step.value = v; }));
    rows.push(stepSlider('Vibración', step.vibration, 0, 255, 5, same, v => { step.vibration = v; }));
    rows.push(stepSlider('Succión', step.suction, 0, 7, 1, same, v => { step.suction = v; }));
    return el('div', { className: 'step' }, ...rows);
  }));
  stepsChanged();
}

function typed() {
  const parsed = parseRhythm($('rhythm').value);
  $('textError').textContent = parsed.error ?? '';
  if (parsed.error) return;
  editing.steps = parsed.steps;
  stepsChanged({ text: false });
}

function save() {
  try {
    saveLibrary(saveRhythm(library, $('rhythmName').value, formatRhythm(editing.steps)));
  } catch (error) {
    return say(error.message);
  }
  const saved = library.mine.find(r => r.name.toLowerCase() === $('rhythmName').value.trim().slice(0, 30).toLowerCase());
  editing.id = saved.id;
  $('deleteRhythm').hidden = false;
  say(`Guardado: ${saved.name}.`);
}

function playEditor() {
  if (activity?.id === 'editor') return stopEverything('Detenido.');
  const opened = editing.opened;
  return playProgram({
    id: 'editor', type: 'rhythm', title: $('rhythmName').value.trim() || 'Ritmo en pruebas',
    steps: structuredClone(editing.steps),
    nextSteps: () => (editing.opened === opened ? structuredClone(editing.steps) : null),
  });
}

// ───── A mano ─────
// Devuelve el aviso de lo que se haya guardado, si se estaba grabando.
function resetManual() {
  const saved = endRecording();
  Object.assign(manualState, { suction: 0, mode: 0 });
  for (const id of ['speed', 'vibration']) { $(id).value = 0; $(`${id}Value`).textContent = '0'; }
  syncPad();
  return saved;
}

const manualAllowed = () => controller !== null && activity === null;

function sendManual() {
  $('speedValue').textContent = $('speed').value;
  $('vibrationValue').textContent = $('vibration').value;
  syncPad();
  if (!manualAllowed()) return;
  capture();
  return controller.drive({ side: manualState.side, speed: Number($('speed').value), vibration: Number($('vibration').value) });
}

// Mando táctil: a lo ancho el giro y a lo alto la vibración, dentro de los topes. Es otra forma de mover
// los dos mandos de debajo.
let padPointer = null;
function syncPad() {
  for (const [id, name] of [['speed', '--x'], ['vibration', '--y']]) {
    $('pad').style.setProperty(name, $(id).value / ($(id).max || 1));
  }
}

function movePad(event) {
  if (!manualAllowed() || event.pointerId !== padPointer) return;
  const box = $('pad').getBoundingClientRect();
  const along = (distance, size) => {
    const part = clamp((distance - 16) / (size - 32), 0, 1);
    return part < 0.04 ? 0 : part; // junto al borde es cero
  };
  if (manualState.side !== 'right') $('speed').value = Math.round(along(event.clientX - box.left, box.width) * settings.limits.speed);
  $('vibration').value = Math.round(along(box.bottom - event.clientY, box.height) * settings.limits.vibration);
  return sendManual();
}

// ───── Grabar lo que se hace a mano ─────
let record = null; // { start, events, timer } mientras se graba
const recordedAt = () => (Date.now() - record.start) / 1000;

function capture() {
  record?.events.push({
    t: recordedAt(), side: manualState.side, speed: Number($('speed').value), vibration: Number($('vibration').value),
    suction: manualState.suction, mode: manualState.mode,
  });
}

function showRecording() {
  $('record').textContent = record ? `Terminar y guardar (${clock(recordedAt())})` : 'Grabar como ritmo';
  $('record').setAttribute('aria-pressed', String(record !== null));
}

// Cierra la grabación y la guarda en Ritmos. Devuelve el aviso, o nada si no se estaba grabando.
function endRecording() {
  if (!record) return '';
  const end = recordedAt();
  const { events, timer } = record;
  record = null;
  clearInterval(timer);
  showRecording();
  const steps = recording(events, end);
  if (!steps.length) return 'No se ha grabado nada: mueve algún mando mientras grabas.';
  let number = 1;
  while (library.mine.some(r => r.name === `Grabación ${number}`)) number += 1;
  saveLibrary(saveRhythm(library, `Grabación ${number}`, formatRhythm(steps)));
  renderRhythms();
  return `Guardado en Ritmos: Grabación ${number}.`;
}

function toggleRecording() {
  if (record) { say(endRecording()); return; }
  if (!manualAllowed()) return;
  record = { start: Date.now(), events: [], timer: setInterval(showRecording, 500) };
  capture();
  showRecording();
  status('Grabando: mueve los mandos. Al terminar se guarda en Ritmos.');
}

// ───── Pantalla ─────
function press(container, value) {
  for (const button of $(container).children) button.setAttribute('aria-pressed', String(button.dataset.value === String(value)));
}

function choice(container, action) {
  $(container).addEventListener('click', run(async event => {
    const button = event.target.closest('button');
    if (button) await action(button.dataset.value);
  }));
}

function refresh() {
  const connected = controller !== null;
  const busy = activity !== null;
  document.body.classList.toggle('off', !connected);
  $('connect').textContent = connected ? 'Conectado' : device ? 'Reconectar' : 'Conectar';
  $('connect').disabled = connected;

  $('live').hidden = !busy;
  $('pause').hidden = !busy;
  $('power').hidden = !busy;
  $('pause').textContent = activity?.paused ? 'Reanudar' : 'Pausa';
  $('stop').disabled = !connected;
  $('stop').textContent = busy ? 'PARAR' : 'PARAR TODO';
  $('next').hidden = !(activity?.type === 'session' && activity.phases.length > 1);

  for (const node of document.querySelectorAll('.card')) {
    const mine = busy && activity.id === node.dataset.id;
    node.classList.toggle('on', mine);
    const start = node.querySelector('.play');
    start.textContent = mine ? 'Detener' : 'Empezar';
    start.disabled = !connected;
  }
  $('startCustom').textContent = activity?.id === 'custom' ? 'Detener' : 'Empezar a tu medida';
  $('startCustom').disabled = !connected;
  $('playEditor').textContent = activity?.id === 'editor' ? 'Detener' : 'Probar ritmo';
  $('playEditor').disabled = !connected;

  const from = source();
  press('sources', from);
  for (const button of $('sources').children) button.disabled = busy || (remoteVideo() && button.dataset.value !== 'mic');
  const video = localVideo();
  $('sourceHint').textContent = remoteVideo() ? 'Con vídeos de webs solo puede escuchar por el micrófono.'
    : from === 'mic' ? 'El micrófono solo mide cuánto suena: no graba ni envía nada.'
      : video ? '' : 'Elige un vídeo del iPhone para usar esta opción.';
  $('imageBox').hidden = !wantsImage(from);
  $('aheadBox').hidden = from === 'mic';
  $('invertBox').hidden = !wantsImage(from);
  $('soundBox').hidden = !wantsSound(from);
  const following = activity?.type === 'follow';
  $('follow').textContent = following ? 'Dejar de seguir' : 'Seguir';
  $('follow').disabled = !connected || (!following && from !== 'mic' && !video);

  $('manualHint').textContent = !connected ? 'Conecta el aparato para usar estos mandos.'
    : busy ? `Hay algo en marcha (${activity.title}). Usa los mandos de abajo, o párralo para manejarlo a mano.`
      : 'Se envía mientras mueves cada mando.';
  $('speed').disabled = !manualAllowed() || manualState.side === 'right';
  $('vibration').disabled = !manualAllowed();
  $('pad').classList.toggle('off', !manualAllowed());
  $('pad').querySelector('.x').textContent = manualState.side === 'right' ? 'A la derecha el giro es fijo' : 'Giro →';
  $('record').disabled = !manualAllowed();
  syncPad();
  press('side', manualState.side);
  press('suction', manualState.suction);
  press('mode', manualState.mode);
  for (const id of ['side', 'suction', 'mode']) {
    for (const button of $(id).children) {
      button.disabled = !manualAllowed() || (id === 'suction' && Number(button.dataset.value) > settings.limits.suction);
    }
  }
  showLive();
}

function showSettings() {
  const names = { speed: 'limitSpeed', vibration: 'limitVibration', suction: 'limitSuction' };
  for (const [key, id] of Object.entries(names)) {
    $(id).value = settings.limits[key];
    $(`${id}Value`).textContent = settings.limits[key];
  }
  // A mano tampoco se pasa de los topes (el mando se recorta solo al bajar su máximo).
  for (const [id, key] of [['speed', 'speed'], ['vibration', 'vibration']]) {
    $(id).max = settings.limits[key];
    $(`${id}Value`).textContent = $(id).value;
  }
  // La sesión a medida no puede pedir más de lo que permiten los topes.
  const maxima = [settings.limits.speed, settings.limits.vibration, settings.limits.suction];
  sliderPairs.forEach((pair, i) => { for (const id of pair) $(id).max = maxima[i]; });
}

const TABS = ['video', 'sessions', 'rhythms', 'manual', 'settings'];
function showTab(name) {
  for (const tab of document.querySelectorAll('[role=tab]')) tab.setAttribute('aria-selected', String(tab.dataset.tab === name));
  for (const panel of document.querySelectorAll('[role=tabpanel]')) panel.hidden = panel.id !== `panel-${name}`;
  if (logOpen()) renderLog();
  store('tab', name);
  scrollTo(0, 0);
}

// La barra de abajo cambia de alto: la página deja ese hueco para que no tape nada.
new ResizeObserver(([entry]) => {
  if (!stageOpen()) document.body.style.paddingBottom = `${entry.target.offsetHeight + 24}px`;
}).observe($('dock'));

// ───── Botones ─────
for (let i = 0; i <= 7; i += 1) {
  for (const id of ['suction', 'mode']) {
    const button = el('button', { textContent: i });
    button.dataset.value = i;
    $(id).append(button);
  }
}

on('connect', 'click', connect);
on('stop', 'click', () => stopEverything('Todo parado.'));
on('pause', 'click', togglePause);
on('less', 'click', () => nudge(-0.1));
on('more', 'click', () => nudge(0.1));
on('suctionLess', 'click', () => nudgeSuction(-1));
on('suctionMore', 'click', () => nudgeSuction(1));
on('calm', 'click', () => {
  live.calmUntil = calm() ? 0 : Date.now() + 20000;
  controller?.refresh();
  showLive();
});
on('boost', 'pointerdown', event => {
  if (!activity) return;
  event.preventDefault();
  boostPointer = event.pointerId;
  try { $('boost').setPointerCapture(boostPointer); } catch { /* el dedo ya no está */ }
  setBoost(true);
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  on('boost', type, event => {
    if (event.pointerId !== boostPointer) return;
    boostPointer = null;
    setBoost(false);
  });
}
on('boost', 'contextmenu', event => event.preventDefault());
on('livePulse', 'click', () => nextBeat('pulse'));
on('liveThrob', 'click', () => nextBeat('throb'));
on('next', 'click', () => {
  const phase = activity?.phases?.[currentPhase() + 1];
  if (!phase) return status('Ya es la última fase.');
  const index = activity.starts.findIndex(start => start >= phase.start - 0.05);
  if (index < 0) return;
  activity.elapsed = phase.start;
  controller.jump(index);
  showLive();
});

on('file', 'change', () => {
  const file = $('file').files[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  showVideo(player(url, file), url);
});
on('openLink', 'click', openLink);
on('closeVideo', 'click', () => { showVideo(null); $('file').value = ''; });
on('follow', 'click', startFollow);
choice('sources', value => {
  settings.source = value;
  saveSettings();
  refresh();
  const video = localVideo();
  if (video && !video.paused && !activity) startMonitor(video); else stopMonitor();
});
choice('followChanges', value => { settings.changes = value; saveSettings(); press('followChanges', value); });
const aheadText = tenths => (tenths ? `${(tenths / 10).toFixed(1).replace('.', ',')} s` : 'No');
$('ahead').value = Math.round(settings.lead * 10);
$('aheadValue').textContent = aheadText(Number($('ahead').value));
on('ahead', 'input', () => {
  settings.lead = Number($('ahead').value) / 10;
  $('aheadValue').textContent = aheadText(Number($('ahead').value));
  saveSettings();
});
$('invert').checked = settings.invert;
on('invert', 'change', () => { settings.invert = $('invert').checked; saveSettings(); });
for (const [id, key] of [['sensitivity', 'imageSensitivity'], ['soundSensitivity', 'soundSensitivity']]) {
  $(id).value = settings[key];
  $(`${id}Value`).textContent = $(id).value;
  on(id, 'input', () => { settings[key] = Number($(id).value); $(`${id}Value`).textContent = $(id).value; saveSettings(); });
}
$('autoFollow').checked = settings.autoFollow;
on('autoFollow', 'change', () => { settings.autoFollow = $('autoFollow').checked; saveSettings(); });
press('followChanges', settings.changes);

choice('minutes', value => { settings.minutes = Number(value); saveSettings(); press('minutes', value); renderSessions(); });
press('minutes', settings.minutes);
for (const [low, high] of sliderPairs) {
  on(low, 'input', () => { if (+$(low).value > +$(high).value) $(high).value = $(low).value; showCustom(); });
  on(high, 'input', () => { if (+$(high).value < +$(low).value) $(low).value = $(high).value; showCustom(); });
}
for (const id of customIds) {
  on(id, 'change', () => { store('custom', JSON.stringify(Object.fromEntries(customIds.map(i => [i, $(i).value])))); showCustom(); });
}
on('startCustom', 'click', startCustom);

on('newRhythm', 'click', () => openEditor(null));
on('back', 'click', closeEditor);
on('addStep', 'click', () => { editing.steps.push({ ...editing.steps.at(-1) }); renderSteps(); });
on('rhythm', 'input', typed);
on('rhythm', 'change', () => { if (!parseRhythm($('rhythm').value).error) renderSteps(); });
on('saveRhythm', 'click', save);
on('deleteRhythm', 'click', () => {
  if (!confirm('¿Borrar este ritmo guardado?')) return;
  saveLibrary(removeRhythm(library, editing.id));
  closeEditor();
  say('Ritmo borrado.');
});
on('playEditor', 'click', playEditor);

choice('side', value => {
  const hadMode = manualState.mode > 0;
  manualState.side = value;
  manualState.mode = 0;
  refresh();
  // Las dos órdenes se piden seguidas, sin esperar entre medias: así un PARAR posterior anula ambas.
  return Promise.all([hadMode && manualAllowed() ? controller.setMode(0) : null, sendManual()]);
});
on('speed', 'input', sendManual);
on('vibration', 'input', sendManual);
choice('suction', value => {
  if (!manualAllowed()) return;
  manualState.suction = Number(value);
  capture();
  refresh();
  return controller.setSuction(manualState.suction);
});
choice('pulse', value => setBeat('pulse', Number(value)));
choice('throb', value => setBeat('throb', Number(value)));
choice('mode', value => {
  if (!manualAllowed()) return;
  manualState.mode = Number(value);
  capture();
  refresh();
  return controller.setMode(manualState.mode);
});
on('record', 'click', toggleRecording);
on('pad', 'pointerdown', event => {
  if (!manualAllowed()) return;
  event.preventDefault();
  padPointer = event.pointerId;
  try { $('pad').setPointerCapture(padPointer); } catch { /* el dedo ya no está */ }
  return movePad(event);
});
on('pad', 'pointermove', movePad);
for (const type of ['pointerup', 'pointercancel']) {
  on('pad', type, event => { if (event.pointerId === padPointer) padPointer = null; });
}
on('openStage', 'click', openStage);
on('closeStage', 'click', closeStage);

for (const [id, key] of [['limitSpeed', 'speed'], ['limitVibration', 'vibration'], ['limitSuction', 'suction']]) {
  on(id, 'input', () => {
    const before = `${$('speed').value},${$('vibration').value}`;
    settings.limits[key] = Number($(id).value);
    saveSettings();
    showSettings();
    showCustom();
    controller?.refresh();
    // Lo que esté puesto a mano por encima del tope nuevo baja al momento.
    const pending = [];
    if (manualAllowed()) {
      if (manualState.suction > settings.limits.suction) {
        manualState.suction = settings.limits.suction;
        capture();
        pending.push(controller.setSuction(manualState.suction));
      }
      if (before !== `${$('speed').value},${$('vibration').value}` && !manualState.mode) pending.push(sendManual());
    }
    refresh();
    return Promise.all(pending);
  });
}

on('logDetails', 'toggle', () => { if (logOpen()) renderLog(); });
for (const chip of document.querySelectorAll('[data-note]')) chip.addEventListener('click', () => addLog('note', chip.dataset.note));
function addNote() {
  const text = $('noteText').value.trim();
  if (!text) return;
  addLog('note', text);
  $('noteText').value = '';
}
on('addNote', 'click', addNote);
on('noteText', 'keydown', event => { if (event.key === 'Enter') addNote(); });
on('copyLog', 'click', copyLog);
on('clearLog', 'click', clearLog);
on('onlyRx', 'change', renderLog);

// Si se cambia de app o se bloquea la pantalla, se para.
document.addEventListener('visibilitychange', run(async () => {
  clearLog(); // al salir de la app el registro se borra (y, al volver, lo que se apuntara mientras tanto)
  if (document.hidden && controller) await stopEverything('Parado al salir de la página.');
}));
window.addEventListener('pagehide', clearLog);

for (const tab of document.querySelectorAll('[role=tab]')) tab.addEventListener('click', () => showTab(tab.dataset.tab));

$('version').textContent = `Versión ${new URL(import.meta.url).searchParams.get('v')}`;
showSettings();
showBeats();
loadCustom();
showCustom();
renderSessions();
renderRhythms();
showTab(TABS.includes(load('tab')) ? load('tab') : 'video');
refresh();
// Los subtítulos se quitaron: se libera lo que dejaron descargado en el iPhone (unos 165 MB).
globalThis.caches?.delete('transformers-cache').catch(() => {});
store('subs-step', '');
