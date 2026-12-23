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
  aguante: {
    name: 'Aguante',
    phases: [
      { name: 'Calentamiento', share: 0.1, rhythm: WARM },
      { name: 'Primera subida', share: 0.18, rhythm: presets.escalada },
      { name: 'Primer respiro', share: 0.07, rhythm: WARM },
      { name: 'Segunda subida', share: 0.18, rhythm: presets.extremo },
      { name: 'Segundo respiro', share: 0.07, rhythm: WARM },
      { name: 'Tercera subida', share: 0.2, rhythm: presets.relampago },
      { name: 'Remate', share: 0.15, rhythm: presets.latido },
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

// Topes de ritmos, sesiones y vídeo. El giro sale en 140; en Ajustes se puede subir hasta 255.
export const DEFAULT_LIMITS = { speed: 140, vibration: 255, suction: 7 };

// Mandos en directo sobre un paso: la intensidad (1 = como está escrito) escala giro y vibración,
// la succión se puede fijar, y nada pasa de los topes. Con «boost» (A tope) todo va al tope, y las
// pausas también giran; el sentido y los modos del aparato se quedan como estaban.
export function shapeStep(step, { intensity = 1, suction = null, limits = DEFAULT_LIMITS, boost = false } = {}) {
  const scale = (value, max) => Math.max(0, Math.min(max, Math.round(value * intensity)));
  const result = { ...step };
  if (boost) {
    if (step.kind === 'speed' || step.kind === 'pause') Object.assign(result, { kind: 'speed', value: limits.speed });
    return Object.assign(result, { vibration: limits.vibration, suction: limits.suction });
  }
  if (step.kind === 'speed' && step.value > 0) result.value = Math.max(1, scale(step.value, limits.speed));
  if (step.vibration !== null) result.vibration = scale(step.vibration, limits.vibration);
  const wanted = suction ?? step.suction;
  if (wanted !== null) result.suction = Math.min(limits.suction, wanted);
  return result;
}

// Dibujo de un ritmo: en cada tramo, cuánto y cuán fuerte gira a cada lado (0 a 1).
export function profile(steps, buckets) {
  const bars = Array.from({ length: buckets }, () => ({ left: 0, right: 0 }));
  const total = steps.reduce((sum, step) => sum + step.seconds, 0);
  if (!total) return bars;
  const width = total / buckets;
  let start = 0;
  let vibration = 100;
  for (const step of steps) {
    const end = start + step.seconds;
    vibration = step.vibration ?? vibration;
    if (step.kind !== 'pause') {
      const turn = step.kind === 'speed' ? step.value / 140 : step.kind === 'right' ? 0.8 : 0.5;
      const level = Math.min(1, (Math.min(1, turn) + Math.min(1, vibration / 180)) / 2);
      const side = step.kind === 'right' ? 'right' : 'left';
      for (let i = Math.floor(start / width); i < buckets && i * width < end; i += 1) {
        const overlap = Math.min(end, (i + 1) * width) - Math.max(start, i * width);
        if (overlap > 0) bars[i][side] = Math.min(1, bars[i][side] + level * overlap / width);
      }
    }
    start = end;
  }
  return bars;
}

// El aparato para 0,3 s entre dos movimientos distintos (o entre dos modos), como hace «run».
const restBefore = (previous, step) => (previous && previous.kind !== 'pause' && step.kind !== 'pause'
  && (previous.kind !== step.kind || previous.kind === 'mode') ? 0.3 : 0);

// En qué segundo empieza cada paso y cuánto dura la vuelta entera.
export function timeline(steps) {
  let time = 0;
  const starts = steps.map((step, i) => {
    const start = time + restBefore(steps[i - 1], step);
    time = start + step.seconds;
    return start;
  });
  return { starts, length: time };
}

// Pasos de una sesión de 3 a 60 minutos, con el comienzo y el final de cada fase en segundos.
// Cuenta las paradas entre pasos, para que la sesión dure lo pedido.
export function buildSession(key, minutes) {
  const session = sessions[key];
  if (!session) throw new Error(`No existe la sesión ${key}.`);
  if (!Number.isInteger(minutes) || minutes < 3 || minutes > 60) throw new Error('Las sesiones duran de 3 a 60 minutos.');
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
      const rest = restBefore(steps.at(-1), step);
      const remaining = target - time - rest;
      if (remaining < 0.5) break;
      const seconds = Math.min(step.seconds, Math.floor(remaining * 10) / 10);
      steps.push({ ...step, seconds });
      time += rest + seconds;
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
  // Cada rango se recorta a lo que admite el aparato; el giro, al tope elegido (140 si no se dice).
  const range = ([a, b], max) => {
    const [low, high] = [a, b].map(v => Math.min(max, Math.max(0, Math.round(v))));
    return [Math.min(low, high), Math.max(low, high)];
  };
  const speed = range(options.speed, Math.min(255, Math.max(0, options.maxSpeed ?? DEFAULT_LIMITS.speed)));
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

// De pasos a texto, para el editor de ritmos.
export function formatRhythm(steps) {
  const motion = {
    pause: s => `pausa ${s.seconds}`,
    right: s => `der x ${s.seconds}`,
    speed: s => `${s.value}x${s.seconds}`,
    mode: s => `m${s.value}x${s.seconds}`,
  };
  return steps.map(step => motion[step.kind](step)
    + (step.vibration === null ? '' : ` v${step.vibration}`)
    + (step.suction === null ? '' : ` s${step.suction}`)).join(', ');
}

// Mis ritmos y favoritos. Se guardan en el iPhone como texto; lo que esté estropeado se descarta.
export function readLibrary(text) {
  const empty = { favorites: [], mine: [] };
  let data;
  try { data = JSON.parse(text ?? 'null'); } catch { return empty; }
  if (!data || typeof data !== 'object') return empty;
  const list = value => (Array.isArray(value) ? value : []);
  return {
    favorites: list(data.favorites).filter(id => typeof id === 'string'),
    mine: list(data.mine)
      .filter(r => r && [r.id, r.name, r.text].every(v => typeof v === 'string') && !parseRhythm(r.text).error)
      .map(({ id, name, text: steps }) => ({ id, name, text: steps })),
  };
}

export function saveRhythm(library, name, text) {
  const clean = name.trim().slice(0, 30);
  if (!clean) throw new Error('Ponle un nombre al ritmo.');
  const parsed = parseRhythm(text);
  if (parsed.error) throw new Error(parsed.error);
  const same = library.mine.find(r => r.name.toLowerCase() === clean.toLowerCase());
  const saved = { id: same?.id ?? `mio-${Date.now().toString(36)}-${library.mine.length}`, name: clean, text };
  return { ...library, mine: same ? library.mine.map(r => (r === same ? saved : r)) : [...library.mine, saved] };
}

export const removeRhythm = (library, id) => ({
  favorites: library.favorites.filter(f => f !== id),
  mine: library.mine.filter(r => r.id !== id),
});

export const toggleFavorite = (library, id) => ({
  ...library,
  favorites: library.favorites.includes(id) ? library.favorites.filter(f => f !== id) : [...library.favorites, id],
});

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

// Un corte de escena cambia toda la imagen de golpe: no es movimiento y no debe disparar el aparato.
export const SCENE_CUT = 45;
// Tamaño de las imágenes que se miran: la pequeña para cuánto se mueve, la grande para hacia dónde.
export const FRAME = { small: [32, 18], large: [64, 36] };

const luma = (data, pixel) => data[pixel * 4] * 0.299 + data[pixel * 4 + 1] * 0.587 + data[pixel * 4 + 2] * 0.114;

const lumaPlane = (data, count) => Float32Array.from({ length: count }, (_, i) => luma(data, i));

// La imagen a la mitad de tamaño (media de cada 2x2).
function halve(plane, width, height) {
  const [w, h] = [width >> 1, height >> 1];
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = 2 * y * width + 2 * x;
      out[y * w + x] = (plane[i] + plane[i + 1] + plane[i + width] + plane[i + width + 1]) / 4;
    }
  }
  return out;
}

// La imagen anterior movida «rows» filas hacia abajo (con decimales).
function moved(plane, width, height, rows) {
  const out = new Float32Array(plane.length);
  for (let y = 0; y < height; y += 1) {
    const from = Math.min(height - 1, Math.max(0, y - rows));
    const top = Math.floor(from);
    const bottom = Math.min(height - 1, top + 1);
    const mix = from - top;
    for (let x = 0; x < width; x += 1) out[y * width + x] = plane[top * width + x] * (1 - mix) + plane[bottom * width + x] * mix;
  }
  return out;
}

// Lo que falta de movimiento vertical entre dos imágenes ya casi alineadas (Lucas-Kanade, solo lo que cambió).
function leftover(before, after, width, height) {
  let top = 0;
  let bottom = 0;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = y * width + x;
      const change = after[i] - before[i];
      if (Math.abs(change) < 2) continue; // ruido del vídeo
      const slope = (after[i + width] - after[i - width] + before[i + width] - before[i - width]) / 4;
      top += change * slope;
      bottom += slope * slope;
    }
  }
  return bottom ? Math.max(-2, Math.min(2, -top / bottom)) : 0;
}

// Hacia dónde se mueve la imagen en vertical, en filas por fotograma: positivo baja, negativo sube.
// Se mide de grande a pequeño: primero en la imagen reducida, donde los movimientos grandes se ven bien, y se
// afina en las más grandes. Así una textura fina no confunde cuando el movimiento es rápido.
export function verticalMotion(previous, current, width, height) {
  if (previous.length !== width * height * 4 || current.length !== previous.length) return 0;
  const levels = [{ before: lumaPlane(previous, width * height), after: lumaPlane(current, width * height), width, height }];
  while (levels.at(-1).height >= 12 && levels.at(-1).width >= 4) {
    const { before, after, width: w, height: h } = levels.at(-1);
    levels.push({ before: halve(before, w, h), after: halve(after, w, h), width: w >> 1, height: h >> 1 });
  }
  let rows = 0;
  for (let i = levels.length - 1; i >= 0; i -= 1) {
    const { before, after, width: w, height: h } = levels[i];
    if (i < levels.length - 1) rows *= 2;
    rows += leftover(moved(before, w, h, rows), after, w, h);
  }
  return Math.max(-8, Math.min(8, rows));
}

// Lee la imagen del vídeo: cuánto se mueve (0 a 1, con corte de escena ignorado) y hacia dónde.
export function createImageReader(sensitivity = () => 3) {
  const smooth = createSmoother();
  let small = null;
  let large = null;
  let level = 0;
  return {
    reset() { small = null; large = null; }, // al cambiar de imagen de origen no se compara con la anterior
    read(smallData, largeData, width = FRAME.large[0], height = FRAME.large[1]) {
      let vertical = 0;
      const difference = small ? frameDifference(small, smallData) : null;
      if (difference !== null && difference <= SCENE_CUT) {
        level = smooth(motionLevel(difference, sensitivity()));
        vertical = verticalMotion(large, largeData, width, height);
      }
      small = smallData;
      large = largeData;
      return { level, vertical };
    },
  };
}

// Convierte el movimiento vertical (muestras con su hora en ms) en el sentido en que va la imagen
// ('down' o 'up'; null si no hay) y el ritmo (segundos que dura cada sentido; null si no se ve).
// Un sentido nuevo solo cuenta si aguanta un momento, para que el ruido no lo cambie.
export function createDirection({ dead = 0.05, hold = 150, stale = 1500, memory = 3000 } = {}) {
  let smooth = 0;
  let side = null;
  let candidate = null;
  let since = 0;
  let lastSignal = -Infinity;
  let lastCommit = null;
  let gaps = [];
  return (vertical, now, level = 1) => {
    smooth += (vertical - smooth) * 0.6;
    if (level >= 0.05 && Math.abs(smooth) >= dead) {
      lastSignal = now;
      const next = smooth > 0 ? 'down' : 'up';
      if (next === side) {
        candidate = null;
      } else {
        if (candidate !== next) { candidate = next; since = now; }
        if (now - since >= hold) {
          if (side !== null && lastCommit !== null) gaps = [...gaps, (now - lastCommit) / 1000].slice(-4);
          side = next;
          lastCommit = now;
          candidate = null;
        }
      }
    } else {
      candidate = null;
    }
    const lost = now - lastSignal > stale;
    if (lost) { side = null; candidate = null; }
    if (lastCommit === null || now - lastCommit > memory) gaps = [];
    const sorted = [...gaps].sort((a, b) => a - b);
    const period = sorted.length >= 2 ? sorted[Math.floor(sorted.length / 2)] : null;
    return { side: lost ? null : side, period };
  };
}

// Qué pedir al aparato según el nivel de movimiento. Mismos topes que los ritmos.
export function followPlan(intensity, changes = 'normales') {
  const level = Math.min(1, Math.max(0, intensity));
  const period = Math.max(0.8, 4 - 3.2 * level); // segundos hasta cambiar de sentido
  const periods = { none: Infinity, lentos: period * 1.8, normales: period, rapidos: Math.max(0.5, period * 0.6) };
  return {
    speed: Math.round(40 + 100 * level),
    vibration: Math.round(40 + 140 * level),
    suction: level > 0.5 ? 2 : 1,
    period: periods[changes] ?? period,
  };
}

const MIN_DWELL = 0.8; // lo menos que se queda de un lado al seguir un vídeo: parar, esperar y arrancar lleva su tiempo

export function createController(write) {
  let queue = Promise.resolve();
  let generation = 0;
  let wake = () => {};
  let current = null; // ritmo o seguimiento en marcha
  // A mano: lo último pedido, lo que se está enviando y hacia dónde gira.
  let manual = { wanted: null, sending: null, side: 'left', speed: 0, vibration: 0 };

  // Bluetooth no admite dos escrituras a la vez: se envían en fila. «beat» marca las de los latidos.
  function enqueue(bytes, beat = false) {
    const result = queue.then(() => write(bytes, beat));
    queue = result.catch(() => {});
    return result;
  }

  // Latido: la app alterna lo pedido y 0. «ms» es lo que dura cada mitad (0 = seguido).
  function beater(packet) {
    const beat = { ms: 0, level: 0, on: true, timer: null, turn: 0 };
    beat.halt = () => {
      beat.turn += 1;
      clearTimeout(beat.timer);
      beat.timer = null;
    };
    // El siguiente golpe solo se programa cuando el anterior ha salido: así no se amontonan.
    const next = () => {
      const turn = beat.turn;
      beat.timer = setTimeout(() => {
        beat.on = !beat.on;
        enqueue(packet(beat.on ? beat.level : 0), true)
          .then(() => { if (turn === beat.turn) next(); }, () => { if (turn === beat.turn) beat.halt(); });
      }, beat.ms);
    };
    // Arranca, sigue o corta el latido según lo que haya puesto ahora.
    beat.start = () => {
      if (!beat.level || !beat.ms) {
        beat.halt();
        beat.on = true;
      } else if (beat.timer === null) next();
    };
    return beat;
  }

  // «Succiona y suelta» y «vibración a golpes». La vibración viaja en la misma orden que el giro a la
  // izquierda, y girando a la derecha o en un modo del aparato esa orden lo cortaría: ahí vibra seguido.
  let spin = 0;       // giro a la izquierda que lleva puesto
  let turning = null; // 'right' o 'mode' mientras no se puede tocar la vibración
  const suck = beater(level => packets.suction(level));
  const buzz = beater(level => packets.speed(spin, level));

  // Todas las órdenes pasan por aquí, también las de parar: los latidos se cortan antes de enviarlas.
  function send(bytes) {
    const [, command, second, , value, vibration] = bytes;
    if (command === 0x0d) {
      suck.level = value;
      suck.on = true;
      suck.start();
    } else if (command === 0x03) {
      spin = second;
      turning = null;
      buzz.level = vibration;
      buzz.start();
      if (!buzz.on) return enqueue(packets.speed(spin, 0)); // en la mitad callada no se rompe el compás
    } else if (second) { // derecha o modo del aparato
      buzz.halt();
      if (!buzz.on) { // que no se quede callado: la vibración se repone antes de la orden
        buzz.on = true;
        enqueue(packets.speed(spin, buzz.level)).catch(() => {});
      }
      spin = 0;
      turning = second === 0x02 ? 'right' : 'mode';
    } else if (turning === 'right') {
      turning = null;
      buzz.start();
    }
    return enqueue(bytes);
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
    current = null;
    manual = { wanted: null, sending: null, side: 'left', speed: 0, vibration: 0 };
    wake();
  }

  // Empieza una tarea larga (ritmo o seguimiento) y corta la anterior.
  function begin() {
    cancel();
    const mine = generation;
    const task = { paused: false, changed: false, jumpTo: null };
    current = task;
    task.cancelled = () => mine !== generation;
    // Nada se envía después de PARAR: se comprueba justo antes de cada orden.
    task.order = bytes => (task.cancelled() ? Promise.resolve() : send(bytes));
    // Espera que se puede interrumpir (parar, pausar, tocar un mando).
    task.sleep = ms => new Promise(resolve => {
      if (task.cancelled()) return resolve();
      const timer = Number.isFinite(ms) ? setTimeout(resolve, ms) : null;
      wake = () => { clearTimeout(timer); resolve(); };
    });
    // Espera completa: las paradas antes de invertir el giro no se acortan.
    task.rest = async ms => {
      const end = Date.now() + ms;
      do await task.sleep(Math.max(0, end - Date.now()));
      while (!task.cancelled() && Date.now() < end);
    };
    // En pausa: lo para todo y espera. Devuelve si llegó a pausar.
    task.hold = async () => {
      if (!task.paused) return false;
      await stopAll();
      while (task.paused && !task.cancelled()) await task.sleep(Infinity);
      return true;
    };
    return task;
  }

  const touch = change => { if (current) { change(current); wake(); } };

  return {
    stop() {
      cancel();
      return stopAll();
    },

    // Mandos mientras algo está en marcha.
    pause: () => touch(task => { task.paused = true; }),
    resume: () => touch(task => { task.paused = false; }),
    refresh: () => touch(task => { task.changed = true; }), // reenvía ya con los mandos nuevos
    jump: index => touch(task => { task.jumpTo = index; }), // salta a ese paso de la vuelta
    get paused() { return current?.paused ?? false; },

    // A mano. Si llegan muchos cambios seguidos solo cuenta el último; al cambiar de lado para antes.
    drive(wanted, { gap = 300 } = {}) {
      const state = manual;
      const mine = generation;
      const order = bytes => (mine === generation ? send(bytes) : Promise.resolve());
      state.wanted = wanted;
      state.sending ??= (async () => {
        try {
          await null;
          while (state.wanted && mine === generation) {
            let next = state.wanted;
            if (next.side !== state.side) {
              if (state.side === 'right') await order(packets.modeStop());
              else if (state.speed > 0) await order(packets.speed(0, state.vibration));
              else await null;
              if (state.side === 'right' || state.speed > 0) await new Promise(resolve => setTimeout(resolve, gap));
              next = state.wanted; // pudo cambiar mientras paraba
            }
            state.wanted = null;
            state.side = next.side;
            state.vibration = next.vibration;
            if (next.side === 'right') {
              state.speed = 0;
              // La vibración va antes: mandarla después podría parar el giro.
              await order(packets.speed(0, next.vibration));
              await order(packets.right());
            } else {
              state.speed = next.speed;
              await order(packets.speed(next.speed, next.vibration));
            }
          }
        } finally {
          state.sending = null;
        }
      })();
      return state.sending;
    },
    setSuction: level => send(packets.suction(level)),
    // Cambia la velocidad del «succiona y suelta» sobre la marcha; vale para todo lo que use succión.
    setPulse(ms) {
      if (ms === suck.ms) return Promise.resolve();
      suck.ms = ms;
      suck.halt();
      return suck.level ? send(packets.suction(suck.level)) : Promise.resolve();
    },
    // Lo mismo con la vibración.
    setThrob(ms) {
      if (ms === buzz.ms) return Promise.resolve();
      buzz.ms = ms;
      buzz.halt();
      buzz.on = true;
      return buzz.level && !turning ? send(packets.speed(spin, buzz.level)) : Promise.resolve();
    },
    setMode: mode => send(mode ? packets.mode(mode) : packets.modeStop()),

    // Sigue un nivel de movimiento hasta que se llame a stop(). «read» da, en cada vuelta, un número de 0 a 1
    // o { level, wants, period }: con «changes» = 'compas', si la imagen pide un lado ('left' o 'right') se
    // cambia a él (sin pasar de un cambio cada 0,8 s) y, sin lado, se sigue el ritmo visto (period, en segundos).
    // A la izquierda ajusta velocidad y vibración; a la derecha, la vibración solo cambia al tocar un mando.
    async follow(read, { onTick = () => {}, shape = step => step, changes = 'normales', tick = 250, gap = 300, unit = 1000 } = {}) {
      const task = begin();
      const { cancelled, order } = task;
      const nothing = { speed: -1, vibration: -1, suction: -1 };
      let direction = 'left';
      let sent = { ...nothing };

      const nextPlan = (level, mode) => {
        const base = followPlan(level, mode);
        const step = shape({ kind: 'speed', value: base.speed, vibration: base.vibration, suction: base.suction });
        return { speed: step.value, vibration: step.vibration, suction: step.suction, period: base.period };
      };
      const setSuction = async plan => {
        if (plan.suction === sent.suction) return;
        sent.suction = plan.suction;
        await order(packets.suction(plan.suction));
      };
      const adjust = async (plan, touched) => {
        await setSuction(plan);
        if (direction === 'right') {
          // A la derecha no se manda velocidad: lo devolvería a la izquierda. Si se toca un mando,
          // se pone la vibración nueva y se vuelve a pedir el giro.
          if (!touched || plan.vibration === sent.vibration) return;
          sent.vibration = plan.vibration;
          await order(packets.speed(0, plan.vibration));
          await order(packets.right());
          return;
        }
        if (Math.abs(plan.speed - sent.speed) < 5 && Math.abs(plan.vibration - sent.vibration) < 8) return;
        sent = { ...sent, speed: plan.speed, vibration: plan.vibration };
        await order(packets.speed(plan.speed, plan.vibration));
      };
      const flip = async plan => {
        // Parar, esperar y arrancar al otro lado. Vibración y succión van antes que el giro.
        await order(direction === 'left' ? packets.speed(0, Math.max(sent.vibration, 0)) : packets.modeStop());
        await task.rest(gap);
        if (cancelled() || task.paused) return;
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
          if (await task.hold()) {
            direction = 'left';
            sent = { ...nothing };
            lastFlip = Date.now();
            continue;
          }
          const touched = task.changed; // un mando tocado desde la vuelta anterior
          task.changed = false;
          const reading = read();
          const sample = typeof reading === 'number' ? { level: reading } : reading;
          const mode = typeof changes === 'function' ? changes() : changes;
          const plan = nextPlan(sample.level, mode);
          onTick(direction, plan);
          const waited = Date.now() - lastFlip;
          let due;
          let keepsTime = false; // al compás se cuenta desde que se decide el cambio, no desde que termina
          if (plan.period === Infinity) due = direction === 'right';
          else if (mode === 'compas' && sample.wants) { keepsTime = true; due = sample.wants !== direction && waited >= MIN_DWELL * unit; }
          else if (mode === 'compas' && sample.period) { keepsTime = true; due = waited >= Math.max(MIN_DWELL, sample.period) * unit; }
          else due = waited >= plan.period * unit;
          if (due) {
            const decided = Date.now();
            await flip(plan);
            lastFlip = keepsTime ? decided : Date.now();
          } else {
            await adjust(plan, touched);
          }
          await task.sleep(tick);
        }
      } finally {
        if (!cancelled()) await stopAll();
      }
    },

    // Repite las vueltas hasta que se llame a stop(). Al acabar o fallar, para todo.
    // «shape» aplica los mandos en directo a cada paso antes de enviarlo.
    async run(nextRound, { vibration = 0, onStep = () => {}, shape = step => step, gap = 300, unit = 1000 } = {}) {
      const task = begin();
      const { cancelled, order } = task;

      let active = 'pause';
      const base = { vibration, suction: 0 }; // lo que dice el ritmo, sin mandos
      const sent = { vibration, suction: 0 }; // lo que tiene puesto el aparato
      // Envía un paso. «all» repite todo, aunque el paso no lo nombre (tras pausa o al tocar un mando).
      const apply = async (step, all) => {
        const wanted = shape({ ...step, vibration: step.vibration ?? base.vibration, suction: step.suction ?? base.suction });
        // Antes de la orden de giro: enviar la vibración después podría pararlo.
        if (all || step.suction !== null || wanted.suction !== sent.suction) {
          sent.suction = wanted.suction;
          await order(packets.suction(wanted.suction));
        }
        const changed = wanted.vibration !== sent.vibration;
        sent.vibration = wanted.vibration;
        if (wanted.kind !== 'speed' && (all || step.vibration !== null || changed)) await order(packets.speed(0, sent.vibration));
        if (wanted.kind === 'speed') await order(packets.speed(wanted.value, sent.vibration));
        if (wanted.kind === 'mode') await order(packets.mode(wanted.value));
        if (wanted.kind === 'right') await order(packets.right());
        return wanted.kind; // «A tope» convierte una pausa en giro
      };

      try {
        await order(packets.speed(0, vibration));
        await order(packets.modeStop());
        while (!cancelled()) {
          const steps = nextRound();
          if (!steps?.length) return;
          for (let index = 0; index < steps.length; index += 1) {
            if (cancelled()) return;
            const step = steps[index];
            // Entre velocidades, o repitiendo sentido, no para; en cualquier otro cambio, sí.
            const continues = active === step.kind && active !== 'mode';
            if (active !== 'pause' && !continues) {
              await order(active === 'speed' ? packets.speed(0, sent.vibration) : packets.modeStop());
              if (step.kind !== 'pause') await task.rest(gap);
            }
            const resumed = await task.hold();
            if (resumed) active = 'pause';
            if (cancelled()) return;
            if (task.jumpTo === null) {
              onStep(index + 1, steps.length, step);
              base.vibration = step.vibration ?? base.vibration;
              base.suction = step.suction ?? base.suction;
              task.changed = false;
              active = await apply(step, resumed);

              let left = step.seconds * unit;
              let waited = false;
              while (!cancelled() && task.jumpTo === null) {
                if (await task.hold()) {
                  task.changed = true;
                } else if (task.changed) {
                  task.changed = false;
                  active = await apply(step, true);
                } else if (waited && left <= 0) {
                  break;
                } else {
                  const from = Date.now();
                  await task.sleep(Math.max(0, left));
                  left -= Date.now() - from;
                  waited = true;
                }
              }
            }
            if (task.jumpTo !== null) {
              index = Math.min(steps.length, Math.max(0, task.jumpTo)) - 1;
              task.jumpTo = null;
            }
          }
        }
      } finally {
        // Si se canceló, ya para quien canceló.
        if (!cancelled()) await stopAll();
      }
    },
  };
}

// Lo que el aparato está haciendo, deducido de lo que se le envía, para dibujarlo en la pantalla.
export const IDLE_STATE = Object.freeze({ speed: 0, turn: null, vibration: 0, suction: 0, mode: 0 });
export function deviceState(state, bytes) {
  const [, command, second, , value, vibration] = bytes;
  if (command === 0x03) {
    return { ...state, speed: second, turn: second > 0 ? 'left' : null, vibration, mode: second > 0 ? 0 : state.mode };
  }
  if (command === 0x0d) return { ...state, suction: value };
  if (second === 0x02) return { ...state, turn: 'right', speed: 0, mode: 0 };
  if (second === 0x01) return { ...state, mode: value, turn: null, speed: 0 };
  return { ...state, mode: 0, turn: state.turn === 'right' ? null : state.turn };
}

// Convierte lo hecho a mano en los pasos de un ritmo. «events» son los cambios ({ t en segundos, side,
// speed, vibration, suction, mode }) y «end» el segundo en que se dejó de grabar. Se mira cada medio
// segundo, para que arrastrar el dedo deje escalones y no cientos de trozos diminutos.
export function recording(events, end, { slot = 0.5, most = 200 } = {}) {
  if (!events.length) return [];
  const start = events[0].t;
  const size = Math.max(slot, (end - start) / most);
  const stepAt = event => {
    const [kind, value] = event.mode > 0 ? ['mode', event.mode]
      : event.side === 'right' ? ['right', 0]
        : event.speed > 0 ? ['speed', event.speed] : ['pause', 0];
    return { kind, value, vibration: event.vibration, suction: event.suction };
  };
  const alike = (a, b) => a.kind === b.kind && a.suction === b.suction && Math.abs(a.vibration - b.vibration) < 12
    && (a.kind === 'mode' ? a.value === b.value : Math.abs(a.value - b.value) < 8);
  const idle = step => step.kind === 'pause' && step.vibration === 0 && step.suction === 0;

  const runs = [];
  let next = 0;
  const count = Math.max(0, Math.round((end - start) / size));
  for (let i = 1; i <= count; i += 1) {
    while (next + 1 < events.length && events[next + 1].t <= start + i * size) next += 1;
    const step = stepAt(events[next]);
    if (runs.length && alike(runs.at(-1).step, step)) runs.at(-1).slots += 1;
    else runs.push({ step, slots: 1 });
  }
  while (runs.length && idle(runs[0].step)) runs.shift();
  while (runs.length && idle(runs.at(-1).step)) runs.pop();

  // Un paso no puede pasar de 60 segundos: lo más largo se reparte en trozos iguales.
  return runs.flatMap(({ step, slots }) => {
    const seconds = Math.round(slots * size * 10) / 10;
    const parts = Math.ceil(seconds / 60);
    return Array.from({ length: parts }, () => ({ ...step, seconds: Math.round(seconds / parts * 10) / 10 }));
  });
}
