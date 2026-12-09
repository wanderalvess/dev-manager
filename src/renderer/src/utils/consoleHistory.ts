/** Histórico de comandos do console (↑/↓), sem repetir o último e com limite. */
export const CONSOLE_HISTORY_MAX = 50;

export function pushHistory(history: string[], command: string, max = CONSOLE_HISTORY_MAX): string[] {
  const c = command.trim();
  if (!c || history[history.length - 1] === c) return history;
  const next = [...history, c];
  return next.length > max ? next.slice(next.length - max) : next;
}

/**
 * Navega no histórico. `index` -1 = linha nova (fora do histórico). dir -1 = mais antigo (↑), 1 = mais novo (↓).
 */
export function stepHistory(history: string[], index: number, dir: -1 | 1): { index: number; value: string } {
  if (history.length === 0) return { index: -1, value: '' };
  let next: number;
  if (index === -1) next = dir === -1 ? history.length - 1 : -1;
  else next = index + dir;
  if (next < 0) next = dir === -1 ? 0 : -1;
  if (next >= history.length) next = -1;
  return { index: next, value: next === -1 ? '' : history[next] };
}
