export const DEFAULT_ROUTINE_EXTENSIONS = ['.EXE', '.PC'];

/** Normaliza o texto digitado ("exe, .bat") em extensões maiúsculas com ponto inicial, sem repetir. */
export function parseRoutineExtensions(raw: string): string[] {
  const list = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => (s.startsWith('.') ? s.toUpperCase() : `.${s.toUpperCase()}`));
  return [...new Set(list)];
}

export function formatRoutineExtensions(list: string[] | undefined): string {
  return (list?.length ? list : DEFAULT_ROUTINE_EXTENSIONS).join(', ');
}

/** Texto digitado -> porta de 1 a 65535; null quando vazio, incompleto ou fora da faixa. */
export function parsePort(raw: string): number | null {
  const text = raw.trim();
  if (!/^\d+$/.test(text)) return null;
  const port = Number(text);
  return port >= 1 && port <= 65535 ? port : null;
}
