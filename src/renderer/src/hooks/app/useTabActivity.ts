import { useEffect, useId, useSyncExternalStore } from 'react';
import { createTabActivityStore, type TabActivity, type TabActivityKind } from '../../utils/tabActivity';

const store = createTabActivityStore();

/** Avisa a faixa de abas enquanto `active`; o aviso sai sozinho quando a página desmonta. */
export function useTabActivity(tab: string, kind: TabActivityKind, label: string, active: boolean): void {
  const source = useId();
  useEffect(() => {
    store.set(source, active ? { tab, kind, label } : null);
    return () => store.set(source, null);
  }, [source, tab, kind, label, active]);
}

export const useTabActivities = (): readonly TabActivity[] => useSyncExternalStore(store.subscribe, store.get, store.get);
