import { useCallback, useRef, useState } from 'react';
import type { TestCompleteRouteItem } from '../../../../shared/testCompleteProjectTypes';
import { errorText } from '../../utils/issueRunView';
import { refOfKey, rowKey } from '../../utils/testCompleteLibraryView';

/** Cenários marcados, na ordem em que a pessoa escolheu, e o roteiro montado com eles. */
export function useTestCompleteRoute() {
  const [selected, setSelected] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<ReadonlyMap<string, TestCompleteRouteItem> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const request = useRef(0);

  const load = useCallback(async (keys: readonly string[]) => {
    const mine = ++request.current;
    setError(null);
    setItems(null);
    try {
      const read = await window.electronAPI.testCompleteReadRoute(keys.map(refOfKey));
      if (mine === request.current) setItems(new Map(read.map((item) => [rowKey(item.ref), item])));
    } catch (err) {
      if (mine === request.current) setError(errorText(err));
    }
  }, []);

  const toggle = (key: string) => setSelected((s) => (s.includes(key) ? s.filter((k) => k !== key) : [...s, key]));
  const move = (key: string, step: -1 | 1) =>
    setSelected((s) => {
      const from = s.indexOf(key);
      const to = from + step;
      if (from < 0 || to < 0 || to >= s.length) return s;
      const next = [...s];
      [next[from], next[to]] = [next[to], next[from]];
      return next;
    });

  return {
    selected,
    open,
    items,
    error,
    toggle,
    move,
    clear: () => setSelected([]),
    show: () => {
      setOpen(true);
      void load(selected);
    },
    reload: () => void load(selected),
    close: () => {
      request.current++;
      setOpen(false);
    }
  };
}
