// El aparato dibujado en movimiento: las aspas giran hacia donde gira (izquierda o derecha), el borde
// tiembla con la vibración y los anillos se cierran hacia dentro con la succión. Un mismo estado se pinta
// en todos los lienzos que se le den; solo anima mientras hay algo en marcha y la página se ve.
const BLADES = 6;
const TAU = Math.PI * 2;

export function createRotor() {
  const canvases = [];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const scheme = matchMedia('(prefers-color-scheme: dark)');
  let state = { speed: 0, turn: null, vibration: 0, suction: 0, mode: 0 };
  let colors = null;
  let angle = 0;
  let time = 0;
  let last = 0;
  let frame = 0;

  const active = () => Boolean(state.turn || state.vibration || state.suction || state.mode);
  // Vueltas por segundo. A la derecha el aparato tiene una velocidad fija; en un modo, la suya.
  const spin = () => (state.turn === 'left' ? -(0.12 + state.speed / 255 * 1.3)
    : state.turn === 'right' ? 0.6 : state.mode ? 0.3 * Math.sin(time * (1 + state.mode / 3)) : 0);

  function palette() {
    const style = getComputedStyle(document.documentElement);
    const read = name => style.getPropertyValue(name).trim();
    return Object.fromEntries(['text', 'line', 'surface', 'left', 'right', 'vib', 'suc'].map(n => [n, read(`--${n}`)]));
  }

  function blade(ctx, radius, rotation, lean) {
    ctx.save();
    ctx.rotate(rotation);
    ctx.beginPath();
    ctx.moveTo(radius * 0.2, 0);
    ctx.bezierCurveTo(radius * 0.36, -radius * 0.2 * lean, radius * 0.6, -radius * 0.26 * lean, radius * 0.68, -radius * 0.04 * lean);
    ctx.bezierCurveTo(radius * 0.58, radius * 0.1 * lean, radius * 0.38, radius * 0.12 * lean, radius * 0.2, 0);
    ctx.closePath();
    ctx.restore();
  }

  function draw({ canvas, progress }) {
    if (!canvas.getClientRects().length) return; // escondido
    const ratio = Math.min(3, devicePixelRatio || 1);
    const width = Math.round(canvas.clientWidth * ratio);
    const height = Math.round(canvas.clientHeight * ratio);
    if (!width || !height) return;
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);
    const radius = Math.min(width, height) / 2;
    const unit = Math.max(1, radius / 90);
    ctx.save();
    ctx.translate(width / 2, height / 2);

    const circle = (r, color, line) => {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.strokeStyle = color;
      ctx.lineWidth = line;
      ctx.stroke();
    };

    // Avance de la sesión, por fuera.
    const done = progress?.() ?? null;
    if (done !== null) {
      circle(radius * 0.955, colors.line, unit * 2);
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.955, -TAU / 4, -TAU / 4 + TAU * done);
      ctx.strokeStyle = colors.text;
      ctx.lineWidth = unit * 3;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Vibración: el borde ondula.
    const shake = state.vibration / 255;
    ctx.beginPath();
    for (let i = 0; i <= 180; i += 1) {
      const a = i / 180 * TAU;
      const r = radius * (0.83 + 0.065 * shake * Math.sin(a * 22 + time * 22) * (0.7 + 0.3 * Math.sin(a * 3 - time * 4)));
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.strokeStyle = shake ? colors.vib : colors.line;
    ctx.lineWidth = unit * (1 + shake * 2);
    ctx.stroke();

    // Giro: las aspas, con su estela.
    const turning = spin();
    const color = state.turn === 'left' ? colors.left : state.turn === 'right' ? colors.right
      : state.mode ? colors.suc : null;
    const lean = turning > 0 ? -1 : 1; // la punta se queda atrás
    const trail = Math.min(0.34, Math.abs(turning) * 0.26);
    for (const [ghost, alpha] of [[2, 0.14], [1, 0.3], [0, 1]]) {
      if (ghost && !trail) continue;
      ctx.globalAlpha = color ? alpha : 0.55;
      for (let i = 0; i < BLADES; i += 1) {
        ctx.fillStyle = color ?? (i % 2 ? colors.right : colors.left); // parado: los dos sentidos
        blade(ctx, radius, angle + i * TAU / BLADES - Math.sign(turning) * trail * ghost, lean);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Succión: anillos que se cierran.
    if (state.suction) {
      const pull = state.suction / 7;
      for (let i = 0; i < 3; i += 1) {
        const phase = (time * (0.35 + pull * 0.9) + i / 3) % 1;
        ctx.globalAlpha = Math.sin(phase * Math.PI) * (0.45 + 0.55 * pull);
        circle(radius * (0.74 - 0.52 * phase), colors.suc, unit * (1.2 + pull * 2.4));
      }
      ctx.globalAlpha = 1;
    }

    // Centro.
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.19, 0, TAU);
    ctx.fillStyle = colors.surface;
    ctx.fill();
    circle(radius * 0.19, state.turn ? color : colors.line, unit * 2);
    if (state.mode) {
      ctx.fillStyle = colors.text;
      ctx.font = `600 ${radius * 0.17}px "Avenir Next Condensed", Bahnschrift, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`M${state.mode}`, 0, radius * 0.01);
    }
    ctx.restore();
  }

  const paint = () => { colors ??= palette(); canvases.forEach(draw); };

  function tick(now) {
    frame = 0;
    const delta = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    time += delta;
    angle = (angle + spin() * TAU * delta) % TAU;
    paint();
    if (active() && !document.hidden && !still.matches) frame = requestAnimationFrame(tick);
  }

  // Pinta ya y, si hay algo en marcha, sigue animando.
  function redraw() {
    paint();
    if (!frame && active() && !document.hidden && !still.matches) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  // Al aparecer o cambiar de tamaño un lienzo, se vuelve a pintar.
  const observer = new ResizeObserver(redraw);
  scheme.addEventListener('change', () => { colors = null; redraw(); });
  document.addEventListener('visibilitychange', redraw);

  return {
    attach(canvas, progress = null) {
      canvases.push({ canvas, progress });
      observer.observe(canvas);
    },
    set(next) { state = next; redraw(); },
    redraw,
  };
}
