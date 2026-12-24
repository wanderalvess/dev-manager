import { useEffect, useRef, useSyncExternalStore } from 'react';
import { hasPageRefresh, onPageRefreshChange, registerPageRefresh } from '../../utils/pageRefreshBus';

/** Liga a recarga desta tela ao botão Recarregar do topo e ao Ctrl+K. `tab` é o id da aba no AppPageHost. */
export function usePageRefresh(tab: string, handler: () => unknown): void {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  });
  useEffect(() => registerPageRefresh(tab, () => handlerRef.current()), [tab]);
}

/** A tela aberta tem recarga própria? Decide o que o botão do topo promete. */
export const useHasPageRefresh = (tab: string): boolean => useSyncExternalStore(onPageRefreshChange, () => hasPageRefresh(tab));
