/**
 * Buffer do log em streaming (plano-tela-containers, B7): junta pedaços que cortam linhas no meio, guarda só as
 * últimas `max` linhas e, na reconexão com `--since`, descarta o que já foi visto.
 */
export const LOG_STREAM_MAX_LINES = 20_000;

export interface LogStreamBuffer {
  lines: string[];
  /** Pedaço de linha sem `\n` ainda. */
  partial: string;
  /** Timestamp (`--timestamps`) da última linha completa, para reconectar. */
  lastTs: string | null;
}

export const emptyLogBuffer = (): LogStreamBuffer => ({ lines: [], partial: '', lastTs: null });

const TS = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z)\s/;

export function lineTimestamp(line: string): string | null {
  return TS.exec(line)?.[1] ?? null;
}

/**
 * Acrescenta o pedaço. `skipUntil`: ignora linhas com timestamp menor ou igual (a reconexão com `--since`
 * repete a última linha vista).
 */
export function appendLogChunk(
  buf: LogStreamBuffer,
  chunk: string,
  max = LOG_STREAM_MAX_LINES,
  skipUntil: string | null = null
): LogStreamBuffer {
  const parts = (buf.partial + chunk).split(/\r?\n/);
  const partial = parts.pop() ?? '';
  let lastTs = buf.lastTs;
  const fresh: string[] = [];
  for (const line of parts) {
    const ts = lineTimestamp(line);
    if (skipUntil && ts && ts <= skipUntil) continue;
    if (ts) lastTs = ts;
    fresh.push(line);
  }
  const all = fresh.length ? buf.lines.concat(fresh) : buf.lines;
  return { lines: all.length > max ? all.slice(all.length - max) : all, partial, lastTs };
}

/** Parte o texto inicial (resposta do `docker logs`) no mesmo formato do buffer. */
export function bufferFromText(text: string, max = LOG_STREAM_MAX_LINES): LogStreamBuffer {
  return appendLogChunk(emptyLogBuffer(), text.endsWith('\n') ? text : `${text}\n`, max);
}

export function bufferText(buf: LogStreamBuffer): string {
  return buf.partial ? [...buf.lines, buf.partial].join('\n') : buf.lines.join('\n');
}
