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
  return lines;
}

export const lineAt = (lines, time) => lines.find(line => time >= line.start && time < line.end) ?? null;
