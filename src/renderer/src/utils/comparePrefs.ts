/** Preferências da comparação nesta máquina: colunas ignoradas por tabela e o último destino de cada conexão. */
interface ComparePrefs {
  ignored: Record<string, string[]>;
  targets: Record<string, string>;
}

const STORAGE_KEY = 'devManager:dbCompare';

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);

function read(): ComparePrefs {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    const ignored = isRecord(parsed) && isRecord(parsed.ignored) ? parsed.ignored : {};
    const targets = isRecord(parsed) && isRecord(parsed.targets) ? parsed.targets : {};
    return {
      ignored: Object.fromEntries(Object.entries(ignored).map(([t, list]) => [t, Array.isArray(list) ? list.filter((c): c is string => typeof c === 'string') : []])),
      targets: Object.fromEntries(Object.entries(targets).filter((e): e is [string, string] => typeof e[1] === 'string'))
    };
  } catch {
    return { ignored: {}, targets: {} };
  }
}

function write(prefs: ComparePrefs): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    /* sem espaço ou bloqueado: vale só até fechar */
  }
}

export const readIgnoredColumns = (table: string): string[] => read().ignored[table] ?? [];

export function storeIgnoredColumns(table: string, columns: string[]): void {
  const prefs = read();
  const ignored = { ...prefs.ignored, [table]: columns };
  if (columns.length === 0) delete ignored[table];
  write({ ...prefs, ignored });
}

export const readLastTarget = (sourceId: string): string | null => read().targets[sourceId] ?? null;

export function storeLastTarget(sourceId: string, targetId: string): void {
  const prefs = read();
  write({ ...prefs, targets: { ...prefs.targets, [sourceId]: targetId } });
}
