// Órdenes, ritmos y control del aparato, sin interfaz. Igual que la app de Windows.

export const packets = {
  speed: (speed, vibration = 0) => Uint8Array.of(0xa0, 0x03, speed, 0x00, 0x00, vibration, 0xaa),
  mode: mode => Uint8Array.of(0xa0, 0x08, 0x01, 0x00, mode, 0xff),
  right: () => Uint8Array.of(0xa0, 0x08, 0x02, 0x00, 0x01, 0xff),
  modeStop: () => Uint8Array.of(0xa0, 0x08, 0x00, 0x00, 0x00, 0xff),
  suction: level => Uint8Array.of(0xa0, 0x0d, 0x00, 0x00, level, 0xff),
};

const LEFT_SPEED = 120; // en este aparato la velocidad gira a la izquierda

// Ningún preparado pasa de velocidad 140.
export const presets = {
  demoledor: 'izq x 4 v90 s3, 100x3 v110 s3, der x 3 v120 s4, 120x3 v130 s4, der x 2 v140 s4, 140x4 v170 s5, '
    + 'pausa 0.5 v60 s3, der x 1.5 v150 s4, izq x 1.5 v150 s4, der x 1.5 v160 s4, 140x5 v180 s5, pausa 1 v0 s2',
  // Succión siempre en 1 o 2; sentidos alternos cada vez más cortos.
  extremo: '140x1.5 v150 s1, der x 1.5 v160 s2, 140x1 v160 s2, der x 1 v170 s1, 140x0.8 v170 s1, der x 0.8 v180 s2, '
    + '140x0.6 v180 s2, der x 0.6 v180 s1, 140x0.6 v180 s1, der x 0.6 v180 s2, 140x2 v180 s2, der x 2 v180 s2',
  // Variantes con las mismas reglas que Extremo.
  relampago: '140x0.5 v180 s1, der x 0.5 v180 s1, 140x0.5 v180 s2, der x 0.5 v180 s2, '
    + '140x0.7 v150 s1, der x 0.7 v150 s1, 140x0.5 v180 s2, der x 0.5 v180 s2',
  marea: '90x2 v70 s1, der x 2 v100 s1, 110x2 v130 s1, der x 2 v160 s2, 140x2 v180 s2, der x 2 v150 s2, '
    + '110x2 v120 s1, der x 2 v90 s1',
  escalada: '80x2.5 v80 s1, der x 2.5 v100 s1, 100x2 v110 s1, der x 2 v130 s1, 120x1.5 v140 s2, der x 1.5 v150 s2, '
    + '130x1 v160 s2, der x 1 v170 s2, 140x0.6 v180 s2, der x 0.6 v180 s2',
  latido: '140x0.6 v180 s2, der x 0.6 v180 s2, 140x0.6 v180 s2, der x 0.6 v180 s2, '
    + '100x2.5 v90 s1, der x 2.5 v90 s1, 120x2 v120 s1, der x 2 v120 s1',
  izquierdas: '140x3 v170 s2, der x 0.6 v120 s1, 120x2.5 v150 s1, der x 0.6 v120 s1, '
    + '140x2 v180 s2, der x 0.6 v140 s1, 100x3 v130 s1, der x 0.8 v140 s2',
  derechas: '140x0.6 v120 s1, der x 3 v170 s2, 140x0.6 v120 s1, der x 2.5 v150 s1, '
    + '140x0.6 v140 s1, der x 2 v180 s2, 140x0.8 v140 s2, der x 3 v130 s1',
  montana: '60x2 v60 s1, der x 1 v90 s1, 140x1.5 v180 s2, der x 1 v180 s2, 70x2 v70 s1, der x 0.6 v100 s1, '
    + '140x0.6 v180 s2, der x 2 v160 s2',
  olas: '50x3, 80x3, 110x3, 140x4, 110x2, 80x2, pausa 1',
  golpes: '140x1, pausa 0.3, 140x1, pausa 0.3, 140x1, pausa 1, 80x3',
  sentidos: 'izq x 3, der x 3, pausa 1, der x 1, izq x 1',
};

// Sesiones: cada fase se queda con una parte del tiempo y repite su ritmo hasta llenarla.
// Empiezan y acaban suaves (vibración 60 como mucho) y siguen los topes de siempre.
const WARM = '60x4 v50 s1, der x 4 v50 s1, 70x4 v60 s1, der x 4 v60 s1';
const COOL = '70x3 v60 s1, der x 3 v50 s1, 60x3 v50 s1, der x 3 v40 s1';
export const sessions = {
  progresiva: {
    name: 'Progresiva',
    phases: [
      { name: 'Calentamiento', share: 0.2, rhythm: WARM },
      { name: 'Subida', share: 0.3, rhythm: presets.escalada },
      { name: 'Intenso', share: 0.3, rhythm: presets.extremo },
      { name: 'Clímax', share: 0.15, rhythm: presets.relampago },
      { name: 'Descenso', share: 0.05, rhythm: COOL },
    ],
  },
  olas: {
    name: 'Olas',
    phases: [
      { name: 'Calentamiento', share: 0.1, rhythm: WARM },
      { name: 'Primera ola', share: 0.2, rhythm: presets.marea },
      { name: 'Segunda ola', share: 0.2, rhythm: presets.escalada },
      { name: 'Tercera ola', share: 0.2, rhythm: presets.montana },
      { name: 'Remate', share: 0.25, rhythm: presets.latido },
      { name: 'Descenso', share: 0.05, rhythm: COOL },
    ],
  },
  intensa: {
    name: 'Intensa',
    phases: [
      { name: 'Arranque', share: 0.1, rhythm: WARM },
      { name: 'Extremo', share: 0.3, rhythm: presets.extremo },
      { name: 'Más izquierda', share: 0.15, rhythm: presets.izquierdas },
      { name: 'Más derecha', share: 0.15, rhythm: presets.derechas },
      { name: 'Relámpago', share: 0.2, rhythm: presets.relampago },
      { name: 'Descenso', share: 0.1, rhythm: COOL },
    ],
  },
};

// Pasos de una sesión de 5 o 10 minutos, con el comienzo y el final de cada fase en segundos.
// Cuenta la parada de 0,3 s que hay entre pasos, para que la sesión dure lo pedido.
export function buildSession(key, minutes) {
  const session = sessions[key];
  if (!session) throw new Error(`No existe la sesión ${key}.`);
  if (![5, 10].includes(minutes)) throw new Error('Las sesiones duran 5 o 10 minutos.');
  const GAP = 0.3;
  const budget = minutes * 60;
  const steps = [];
  const phases = [];
  let time = 0;
  let share = 0;
  for (const phase of session.phases) {
    share += phase.share;
    const target = share * budget;
    const base = parseRhythm(phase.rhythm).steps;
    const start = time;
    for (let i = 0; ; i++) {
      const step = base[i % base.length];
      const remaining = target - time;
      if (remaining < 0.5 + GAP) break;
      const seconds = Math.min(step.seconds, Math.floor((remaining - GAP) * 10) / 10);
      steps.push({ ...step, seconds });
      time += seconds + GAP;
    }
    phases.push({ name: phase.name, start, end: time });
  }
  return { steps, phases, total: time };
}

// Sesión a medida: eliges la forma, la duración y el rango (mínimo y máximo) de giro, vibración y
// succión; el nivel de la forma (0 a 1) decide dónde estamos entre el mínimo y el máximo.
export const shapes = {
  gradual: 'Subida gradual',
  olas: 'Olas',
  triangulo: 'Sube y baja',
  constante: 'Constante',
  aleatoria: 'Aleatoria',
};
const CURVES = {
  // Sube del 10 % al máximo durante el 85 % del tiempo y baja casi hasta el mínimo al final.
  gradual: t => (t < 0.85 ? 0.1 + 0.9 * (t / 0.85) : 1 - 0.95 * ((t - 0.85) / 0.15)),
  olas: t => 0.5 - 0.5 * Math.cos(2 * Math.PI * 3 * t), // tres olas, empieza y acaba abajo
  triangulo: t => (t < 0.5 ? 2 * t : 2 * (1 - t)),
  constante: () => 1,
};
// Segundos por cada sentido, del nivel más bajo al más alto.
const CHANGE_PERIODS = {
  none: null,
  lentos: [4, 2],
  normales: [3, 1.2],
  rapidos: [2, 0.8],
  muyrapidos: [1, 0.5],
};

export function customSession(options, random = Math.random) {
  const { shape, minutes, changes = 'normales' } = options;
  if (!(shape in shapes)) throw new Error(`No existe la forma ${shape}.`);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 60) throw new Error('La sesión dura de 1 a 60 minutos.');
  if (!(changes in CHANGE_PERIODS)) throw new Error(`No entiendo los cambios de sentido «${changes}».`);
  // Cada rango se recorta a lo que admite el aparato; el giro, al tope de 140 de este modelo.
  const range = ([a, b], max) => {
    const [low, high] = [a, b].map(v => Math.min(max, Math.max(0, Math.round(v))));
    return [Math.min(low, high), Math.max(low, high)];
  };
  const speed = range(options.speed, 140);
  const vibration = range(options.vibration, 255);
  const suction = range(options.suction, 7);
  const periods = CHANGE_PERIODS[changes];
  const between = ([low, high], level) => low + (high - low) * level;

  const GAP = 0.3;
  const budget = minutes * 60;
  const steps = [];
  let time = 0;
  let walk = 0.5;
  let right = false;
  let previous = null;
  while (budget - time >= 0.5) {
    walk = Math.min(1, Math.max(0, walk + (random() - 0.5) * 0.6));
    const level = shape === 'aleatoria' ? walk : CURVES[shape](time / budget);
    const wanted = periods ? between(periods, level) : 2;
    const seconds = Math.min(Math.max(0.5, Math.round(wanted * 10) / 10), Math.floor((budget - time) * 10) / 10);

    let kind = periods && right ? 'right' : 'speed';
    const value = Math.round(between(speed, level));
    if (speed[1] === 0 || (kind === 'speed' && value === 0)) kind = 'pause';
    steps.push({
      kind,
      value: kind === 'speed' ? value : 0,
      seconds,
      vibration: Math.round(between(vibration, level)),
      suction: Math.round(between(suction, level)),
    });
    // Entre dos giros distintos el aparato hace una parada de 0,3 s.
    time += seconds + (previous && previous !== 'pause' && kind !== 'pause' && previous !== kind ? GAP : 0);
    previous = kind;
    if (periods) right = !right;
  }
  return { steps, phases: [{ name: shapes[shape], start: 0, end: time }], total: time };
}

const STEP = /^(?:(pausa)\s*|m\s*(\d+)\s*x\s*|(\d+)\s*x\s*|(izq(?:uierda)?)\s*x\s*|(der(?:echa)?)\s*x\s*)(\d+(?:\.\d+)?)(?:\s*v\s*(\d+))?(?:\s*s\s*(\d+))?$/i;

function parseStep(part) {
  const match = STEP.exec(part);
  if (!match) return null;
  const [, pause, mode, speed, left, right, time, vib, suc] = match;

  const seconds = Number(time);
  if (seconds < 0.1 || seconds > 60) return null;
  const vibration = vib === undefined ? null : Number(vib);
  const suction = suc === undefined ? null : Number(suc);
  if (vibration > 255 || suction > 7) return null;

  const step = (kind, value) => ({ kind, value, seconds, vibration, suction });
  if (pause) return step('pause', 0);
  if (left) return step('speed', LEFT_SPEED);
  if (right) return step('right', 0);

  const value = Number(mode ?? speed);
  if (value < 1 || value > (mode ? 7 : 255)) return null;
  return step(mode ? 'mode' : 'speed', value);
}

// Devuelve { steps } o { error }.
export function parseRhythm(text) {
  const steps = [];
  for (const part of text.split(/[,;]/).map(p => p.trim()).filter(Boolean)) {
    const step = parseStep(part);
    if (!step) {
      return { error: `No entiendo el paso «${part}». Ejemplos: 100x3, izq x 3, der x 3, m4x3, pausa 1; se puede añadir v0–v255 y s0–s7 (decimales con punto).` };
    }
    steps.push(step);
  }
  return steps.length ? { steps } : { error: 'Escribe al menos un paso, por ejemplo 100x3.' };
}

// Ocho pasos al azar: velocidades de 40 a 140 y alguna pausa suelta.
export function surprise(random = Math.random) {
  const below = n => Math.floor(random() * n);
  const parts = [];
  let previousWasPause = true; // así no empieza con pausa
  for (let i = 0; i < 8; i++) {
    previousWasPause = !previousWasPause && below(5) === 0;
    parts.push(previousWasPause ? `pausa ${(3 + below(13)) / 10}` : `${(4 + below(11)) * 10}x${1 + below(5)}`);
  }
  return parts.join(', ');
}

// Webs en las que se comprobó (2026-12-01) que el reproductor se saca del propio enlace.
const PLAYERS = [
  // /video/123/titulo  ->  /embed/123
  { path: /^(?:\/[a-z]{2})?\/videos?\/(\d+)(?:\/|$)/, to: m => `/embed/${m[1]}`,
    sites: ['3movs.com', 'alotporn.com', 'bigtitslust.com', 'dafreeporn.com', 'fapcat.com', 'freeporn8.com',
      'justporn.com', 'lesbian8.com', 'maturetubehere.com', 'sexplex.com', 'sortporn.com', 'vikiporn.com',
      'wankado.com', 'xgroovy.com', 'xhand.net', 'xozilla.xxx', 'xtits.xxx', 'yesvids.com'] },
  { path: /^\/video-([a-z0-9]+)\//i, to: m => `/embed/${m[1]}/`, sites: ['eporner.com'] },
  { path: /^\/[^/]+\/[^/]+\/(\d{6,})\/?$/, to: m => `/embed/${m[1]}/`, sites: ['pornone.com'] },
  { path: /^\/video\/(\d+)\/([^/]+)\/?$/, to: m => `/embed/${m[1]}/${m[2]}`, sites: ['fauxporn.com', 'some.porn'] },
];

// Ruta del reproductor para insertar, o null si esa web no está en la lista.
function playerPath(url) {
  for (const { sites, path, to } of PLAYERS) {
    if (!sites.some(site => url.hostname === site || url.hostname.endsWith(`.${site}`))) continue;
    const match = path.exec(url.pathname);
    if (match) return to(match);
  }
  return null;
}

// Qué hacer con un enlace de vídeo. Devuelve { kind, url } o { error }.
export function videoSource(text) {
  const invalid = { error: 'Pega el enlace https de un vídeo concreto.' };
  const typed = text.trim();
  if (!typed || /\s/.test(typed)) return invalid;
  let url;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(typed) ? typed : `https://${typed}`);
  } catch {
    return invalid;
  }
  if (url.protocol !== 'https:' || !url.hostname.includes('.')) return invalid;

  const host = url.hostname.replace(/^(www|m)\./, '');
  if (host === 'youtu.be' || host === 'youtube.com') {
    const match = host === 'youtu.be'
      ? /^\/([\w-]{11})$/.exec(url.pathname)
      : /^\/(?:shorts\/|embed\/|live\/)([\w-]{11})$/.exec(url.pathname)
        ?? /^([\w-]{11})$/.exec(url.pathname === '/watch' ? url.searchParams.get('v') ?? '' : '');
    return match ? { kind: 'youtube', url: `https://www.youtube-nocookie.com/embed/${match[1]}?playsinline=1` } : invalid;
  }
  // Webs con reproductor para insertar: se usa ese en lugar de la página entera.
  const key = url.searchParams.get('viewkey') ?? '';
  if (/(^|\.)pornhub\.com$/.test(url.hostname) && url.pathname === '/view_video.php' && /^[a-z0-9]+$/i.test(key)) {
    return { kind: 'embed', url: `https://www.pornhub.com/embed/${key}` };
  }
  const player = playerPath(url);
  if (player) return { kind: 'embed', url: url.origin + player };
  if (/\.(mp4|m4v|mov|webm|m3u8)$/i.test(url.pathname)) return { kind: 'file', url: url.href };
  return { kind: url.pathname.startsWith('/embed/') ? 'embed' : 'web', url: url.href };
}

// Bytes en hexadecimal separados por espacios, como se leen en el registro: A0 03 3C 00 00 00 AA.
export function formatBytes(bytes) {
  return [...bytes].map(b => b.toString(16).padStart(2, '0')).join(' ').toUpperCase();
}

// Seguir el vídeo: cuánto cambia la imagen entre dos fotogramas pequeños (RGBA).
// Devuelve la media de la diferencia de brillo, de 0 a 255.
export function frameDifference(a, b) {
  const pixels = Math.min(a.length, b.length) / 4;
  let total = 0;
  for (let i = 0; i < pixels * 4; i += 4) {
    total += Math.abs((a[i] - b[i]) * 299 + (a[i + 1] - b[i + 1]) * 587 + (a[i + 2] - b[i + 2]) * 114);
  }
  return pixels ? total / pixels / 1000 : 0;
}

// Pasa esa diferencia a un nivel de 0 a 1. Más sensibilidad (1 a 10) = menos movimiento hace falta.
export function motionLevel(difference, sensitivity) {
  const fullScale = 40 * 0.75 ** (sensitivity - 1);
  return Math.min(1, Math.max(0, (difference - 0.5) / fullScale)); // por debajo de 0,5 es ruido del vídeo
}

// Seguir el sonido: volumen (0 a 1) de una muestra de audio en bytes, donde 128 es silencio.
export function soundRms(bytes) {
  if (!bytes.length) return 0;
  let total = 0;
  for (const byte of bytes) total += ((byte - 128) / 128) ** 2;
  return Math.sqrt(total / bytes.length);
}

// Volumen de un audio ya descodificado, por tramos: devuelve el que corresponde a cada segundo.
// Así se mide el sonido de un vídeo leyendo su archivo, sin tocar lo que se oye.
export function soundEnvelope(channels, sampleRate, window = 0.05) {
  const length = channels[0]?.length ?? 0;
  const size = Math.max(1, Math.round(sampleRate * window));
  const levels = new Float32Array(Math.ceil(length / size));
  for (let slot = 0; slot < levels.length; slot += 1) {
    const end = Math.min(length, (slot + 1) * size);
    let total = 0;
    for (let i = slot * size; i < end; i += 1) {
      let mixed = 0;
      for (const channel of channels) mixed += channel[i];
      total += (mixed / channels.length) ** 2;
    }
    levels[slot] = Math.sqrt(total / (end - slot * size));
  }
  return seconds => levels[Math.max(0, Math.floor(seconds * sampleRate / size))] ?? 0;
}

// Pasa el volumen a un nivel de 0 a 1 en decibelios, que es como se oye. Más sensibilidad (1 a 10)
// = llega al máximo con un sonido más bajo. Un tramo de 30 dB va de silencio a máximo.
export function soundLevel(rms, sensitivity) {
  const ceiling = -4 - 3 * (sensitivity - 1);
  return Math.min(1, Math.max(0, (20 * Math.log10(rms) - (ceiling - 30)) / 30));
}

// Sube rápido con el movimiento y baja despacio, para que no tiemble.
export function createSmoother(attack = 0.5, decay = 0.1) {
  let value = 0;
  return next => {
    value += (next - value) * (next > value ? attack : decay);
    return value;
  };
}

// Qué pedir al aparato según el nivel de movimiento. Mismos topes que los ritmos.
export function followPlan(intensity) {
  const level = Math.min(1, Math.max(0, intensity));
  return {
    speed: Math.round(40 + 100 * level),
    vibration: Math.round(40 + 140 * level),
    suction: level > 0.5 ? 2 : 1,
    period: Math.max(0.8, 4 - 3.2 * level), // segundos hasta cambiar de sentido; nunca menos de 0,8
  };
}

export function createController(write) {
  let queue = Promise.resolve();
  let generation = 0;
  let wake = () => {};

  // Bluetooth no admite dos escrituras a la vez: se envían en fila.
  function send(bytes) {
    const result = queue.then(() => write(bytes));
    queue = result.catch(() => {});
    return result;
  }

  // Intenta las tres paradas aunque falle alguna.
  async function stopAll() {
    const results = await Promise.allSettled(
      [packets.speed(0), packets.modeStop(), packets.suction(0)].map(send));
    const failed = results.find(r => r.status === 'rejected');
    if (failed) throw failed.reason;
  }

  function cancel() {
    generation += 1;
    wake();
  }

  // Empieza una tarea larga (ritmo o seguimiento) y corta la anterior.
  function begin() {
    cancel();
    const mine = generation;
    const cancelled = () => mine !== generation;
    // Nada se envía después de PARAR: se comprueba justo antes de cada orden.
    const order = bytes => (cancelled() ? Promise.resolve() : send(bytes));
    const sleep = ms => new Promise(resolve => {
      if (cancelled()) return resolve();
      const timer = setTimeout(resolve, ms);
      wake = () => { clearTimeout(timer); resolve(); };
    });
    return { cancelled, order, sleep };
  }

  return {
    stop() {
      cancel();
      return stopAll();
    },

    setManual: (speed, vibration) => send(packets.speed(speed, vibration)),
    setSuction: level => send(packets.suction(level)),
    setMode: mode => send(mode ? packets.mode(mode) : packets.modeStop()),

    // Sigue un nivel de movimiento (0 a 1, leído en cada vuelta) hasta que se llame a stop().
    // A la izquierda ajusta velocidad y vibración; a la derecha, la vibración queda como estaba al cambiar.
    async follow(read, { onTick = () => {}, tick = 250, gap = 300, unit = 1000 } = {}) {
      const { cancelled, order, sleep } = begin();
      let direction = 'left';
      let sent = { speed: -1, vibration: -1, suction: -1 };

      const setSuction = async plan => {
        if (plan.suction === sent.suction) return;
        sent.suction = plan.suction;
        await order(packets.suction(plan.suction));
      };
      const adjust = async plan => {
        await setSuction(plan);
        if (Math.abs(plan.speed - sent.speed) < 5 && Math.abs(plan.vibration - sent.vibration) < 8) return;
        sent = { ...sent, speed: plan.speed, vibration: plan.vibration };
        await order(packets.speed(plan.speed, plan.vibration));
      };
      const flip = async plan => {
        // Parar, esperar y arrancar al otro lado. Vibración y succión van antes que el giro.
        await order(direction === 'left' ? packets.speed(0, Math.max(sent.vibration, 0)) : packets.modeStop());
        await sleep(gap);
        if (cancelled()) return;
        await setSuction(plan);
        sent = { ...sent, vibration: plan.vibration };
        if (direction === 'left') {
          direction = 'right';
          await order(packets.speed(0, plan.vibration));
          await order(packets.right());
        } else {
          direction = 'left';
          sent.speed = plan.speed;
          await order(packets.speed(plan.speed, plan.vibration));
        }
      };

      try {
        await order(packets.speed(0, 0));
        await order(packets.modeStop());
        let lastFlip = Date.now();
        while (!cancelled()) {
          const plan = followPlan(read());
          onTick(direction, plan);
          if (Date.now() - lastFlip >= plan.period * unit) {
            await flip(plan);
            lastFlip = Date.now();
          } else {
            await adjust(plan);
          }
          await sleep(tick);
        }
      } finally {
        if (!cancelled()) await stopAll();
      }
    },

    // Repite las vueltas hasta que se llame a stop(). Al acabar o fallar, para todo.
    async run(nextRound, { vibration = 0, onStep = () => {}, gap = 300, unit = 1000 } = {}) {
      const { cancelled, order, sleep } = begin();

      let active = 'pause';
      try {
        await order(packets.speed(0, vibration));
        await order(packets.modeStop());
        while (!cancelled()) {
          const steps = nextRound();
          if (!steps?.length) return;
          for (const [index, step] of steps.entries()) {
            if (cancelled()) return;
            // Entre velocidades, o repitiendo sentido, no para; en cualquier otro cambio, sí.
            const continues = active === step.kind && active !== 'mode';
            if (active !== 'pause' && !continues) {
              await order(active === 'speed' ? packets.speed(0, vibration) : packets.modeStop());
              if (step.kind !== 'pause') await sleep(gap);
            }
            if (cancelled()) return;
            onStep(index + 1, steps.length, step);

            // Antes de la orden de giro: enviar la vibración después podría pararlo.
            if (step.suction !== null) await order(packets.suction(step.suction));
            if (step.vibration !== null) {
              vibration = step.vibration;
              if (step.kind !== 'speed') await order(packets.speed(0, vibration));
            }
            if (step.kind === 'speed') await order(packets.speed(step.value, vibration));
            if (step.kind === 'mode') await order(packets.mode(step.value));
            if (step.kind === 'right') await order(packets.right());
            active = step.kind;
            await sleep(step.seconds * unit);
          }
        }
      } finally {
        // Si se canceló, ya para quien canceló.
        if (!cancelled()) await stopAll();
      }
    },
  };
}
