import { useEffect, useRef } from 'react';
import { registerPageRefresh } from '../../utils/pageRefreshBus';

/** Liga a recarga desta tela ao botão Recarregar do topo e ao Ctrl+K. `tab` é o id da aba no AppPageHost. */
export function usePageRefresh(tab: string, handler: () => unknown): void {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  });
  useEffect(() => registerPageRefresh(tab, () => handlerRef.current()), [tab]);
}
