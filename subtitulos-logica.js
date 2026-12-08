// Lo que no depende de la pantalla ni de los modelos, para poder probarlo.

// De los trozos que devuelve el reconocimiento a líneas de subtítulo. «offset» es el segundo del vídeo en que
// empieza el trozo analizado. Quita ruidos ([Music], (laughs), ♪) y junta las frases repetidas seguidas.
export function cleanLines(chunks, offset = 0) {
  const lines = [];
  for (const chunk of chunks ?? []) {
    const text = String(chunk.text ?? '').replace(/\[[^\]]*\]|\([^)]*\)|♪/g, ' ').replace(/\s+/g, ' ').trim();
    if (!/[a-z0-9]/i.test(text)) continue;
    const [from, to] = chunk.timestamp ?? [];
    const start = offset + (from ?? 0);
    const end = to === null || to === undefined || offset + to <= start ? start + 3 : offset + to;
    const last = lines.at(-1);
    if (last && last.text.toLowerCase() === text.toLowerCase()) last.end = end;
    else lines.push({ start, end, text });
  }
  // El modelo estira cada frase hasta la siguiente aunque haya silencio: se deja en pantalla solo lo que se tarda
  // en leerla (de 3 a 7 segundos).
  for (const line of lines) line.end = Math.min(line.end, line.start + Math.min(7, Math.max(3, 2 + line.text.length * 0.07)));
  return lines;
}

// Parte el sonido en trozos de un minuto como mucho, para que los subtítulos salgan poco a poco. Cada corte se
// hace en el momento más callado de los últimos «slack» segundos, para no partir una frase. Devuelve [desde, hasta].
export function pieces(samples, rate, seconds = 60, slack = 5) {
  const size = Math.round(seconds * rate);
  const window = Math.max(1, Math.round(0.2 * rate));
  const cuts = [];
  let from = 0;
  while (samples.length - from > size) {
    let best = from + size;
    let quietest = Infinity;
    for (let start = from + size - Math.round(slack * rate); start + window <= from + size; start += window) {
      let energy = 0;
      for (let i = start; i < start + window; i += 1) energy += samples[i] * samples[i];
      if (energy < quietest) { quietest = energy; best = start + Math.floor(window / 2); }
    }
    cuts.push([from, best]);
    from = best;
  }
  cuts.push([from, samples.length]);
  return cuts;
}

export const lineAt =(lines, time) => lines.find(line => time >= line.start && time < line.end) ?? null;
