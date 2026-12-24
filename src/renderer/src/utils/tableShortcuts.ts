/** Tabelas fixadas no topo da lateral e as últimas consultadas, de uma conexão. */
export interface TableShortcuts {
  favorites: string[];
  recents: string[];
}

export type ShortcutsByConnection = Record<string, TableShortcuts>;

const STORAGE_KEY = 'devManager:dbTableShortcuts';
export const MAX_RECENT_TABLES = 8;
export const NO_SHORTCUTS: TableShortcuts = { favorites: [], recents: [] };

export function toggleFavorite(s: TableShortcuts, table: string): TableShortcuts {
  const favorites = s.favorites.includes(table) ? s.favorites.filter((t) => t !== table) : [...s.favorites, table].sort((a, b) => a.localeCompare(b));
  return { ...s, favorites };
}

export function touchRecent(s: TableShortcuts, table: string): TableShortcuts {
  if (s.recents[0] === table) return s;
  // Guarda além do que mostra: as favoritas também contam aqui e não podem deixar a lista curta
  return { ...s, recents: [table, ...s.recents.filter((t) => t !== table)].slice(0, MAX_RECENT_TABLES * 2) };
}

/** O que mostrar: sem repetir favorita em recentes e sem tabela que já não existe (com a lista ainda carregando, mostra todas). */
export function visibleShortcuts(s: TableShortcuts, tables: string[]): TableShortcuts {
  const existing = tables.length > 0 ? new Set(tables) : null;
  const exists = (t: string) => !existing || existing.has(t);
  return {
    favorites: s.favorites.filter(exists),
    recents: s.recents.filter((t) => exists(t) && !s.favorites.includes(t)).slice(0, MAX_RECENT_TABLES)
  };
}

/** Nome da tabela de um SELECT como aparece na lista, ou null se não está nela (view, tabela de outro schema). */
export function findListedTable(name: string, tables: string[]): string | null {
  if (tables.includes(name)) return name;
  return tables.includes(`public.${name}`) ? `public.${name}` : null;
}

const names = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []);

export function readStoredShortcuts(): ShortcutsByConnection {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).map(([id, s]) => [id, { favorites: names(s?.favorites), recents: names(s?.recents) }]));
  } catch {
    return {};
  }
}

export function storeShortcuts(all: ShortcutsByConnection): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    /* sem espaço ou bloqueado: vale só até fechar */
  }
}
