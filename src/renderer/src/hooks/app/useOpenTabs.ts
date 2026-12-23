import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isModuleEnabled } from '../../../../shared/appModules';
import { getTabInfo } from '../../components/app/tabs/tabInfo';
import { addTab, closeOtherTabs, closeTab, closeTabsToTheRight, moveTab, parseStoredTabs, type TabsResult } from '../../utils/openTabs';

const OPEN_TABS_KEY = 'devManager.tabs';

function readTabs(activeTab: string): string[] {
  let stored: string[] = [];
  try {
    stored = parseStoredTabs(window.sessionStorage.getItem(OPEN_TABS_KEY), (id) => !!getTabInfo(id));
  } catch {
    // Sem sessionStorage a faixa começa vazia
  }
  return addTab(stored, activeTab, stored[stored.length - 1] ?? '');
}

/** Abas de páginas abertas. A página ativa continua sendo do app; aqui só a lista, na ordem da faixa. */
export function useOpenTabs(activeTab: string, navigate: (tab: string) => void, disabledModules: readonly string[]) {
  const [stored, setStored] = useState(() => readTabs(activeTab));
  const previous = useRef(activeTab);

  // Toda navegação (menu, atalho, Ctrl+K, link entre páginas) ganha aba, ao lado da que estava ativa
  useEffect(() => {
    const after = previous.current;
    previous.current = activeTab;
    setStored((prev) => (prev.includes(activeTab) ? prev : addTab(prev, activeTab, after)));
  }, [activeTab]);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(OPEN_TABS_KEY, JSON.stringify(stored));
    } catch {
      // Sem sessionStorage as abas valem só até recarregar
    }
  }, [stored]);

  // Módulo desligado some da faixa
  const tabs = useMemo(
    () => addTab(stored, activeTab, previous.current).filter((id) => isModuleEnabled(id, disabledModules)),
    [stored, activeTab, disabledModules]
  );

  const apply = useCallback(
    (result: TabsResult) => {
      setStored(result.tabs);
      if (result.active !== activeTab) navigate(result.active);
    },
    [activeTab, navigate]
  );

  return {
    tabs,
    close: useCallback((id: string) => apply(closeTab(tabs, id, activeTab)), [apply, tabs, activeTab]),
    closeOthers: useCallback((id: string) => apply(closeOtherTabs(tabs, id)), [apply, tabs]),
    closeToTheRight: useCallback((id: string) => apply(closeTabsToTheRight(tabs, id, activeTab)), [apply, tabs, activeTab]),
    move: useCallback((id: string, target: string) => setStored(moveTab(tabs, id, target)), [tabs]),
    openInBackground: useCallback((id: string) => setStored(addTab(tabs, id, activeTab)), [tabs, activeTab])
  };
}

export type OpenTabs = ReturnType<typeof useOpenTabs>;
