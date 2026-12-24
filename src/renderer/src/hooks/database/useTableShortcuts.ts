import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  NO_SHORTCUTS,
  findListedTable,
  readStoredShortcuts,
  storeShortcuts,
  toggleFavorite,
  touchRecent,
  visibleShortcuts,
  type ShortcutsByConnection,
  type TableShortcuts
} from '../../utils/tableShortcuts';

/** Favoritas e recentes da conexão ativa, guardadas nesta máquina. */
export function useTableShortcuts(connectionId: string, tables: string[]) {
  const [all, setAll] = useState<ShortcutsByConnection>(readStoredShortcuts);

  useEffect(() => storeShortcuts(all), [all]);

  const update = useCallback(
    (change: (s: TableShortcuts) => TableShortcuts) => {
      if (!connectionId) return;
      setAll((prev) => {
        const current = prev[connectionId] ?? NO_SHORTCUTS;
        const next = change(current);
        return next === current ? prev : { ...prev, [connectionId]: next };
      });
    },
    [connectionId]
  );

  const toggle = useCallback((table: string) => update((s) => toggleFavorite(s, table)), [update]);
  const touch = useCallback(
    (name: string) => {
      const table = findListedTable(name, tables);
      if (table) update((s) => touchRecent(s, table));
    },
    [update, tables]
  );

  const current = all[connectionId] ?? NO_SHORTCUTS;
  const visible = useMemo(() => visibleShortcuts(current, tables), [current, tables]);
  return { ...visible, isFavorite: (table: string) => current.favorites.includes(table), toggle, touch };
}

export type TableShortcutsState = ReturnType<typeof useTableShortcuts>;
