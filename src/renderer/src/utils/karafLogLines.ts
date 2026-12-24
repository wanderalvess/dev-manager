export const DEFAULT_LOG_LINES = 200;
const MAX_LOG_LINES = 5000;

/** Quantidade digitada no campo do log, entre 1 e 5000. Vazio ou texto que não é número mantém `fallback`. */
export function parseLogLineCount(text: string, fallback: number): number {
  const value = Math.trunc(Number(text));
  if (!text.trim() || !Number.isFinite(value)) return fallback;
  return Math.min(MAX_LOG_LINES, Math.max(1, value));
}
