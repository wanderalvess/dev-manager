import { useCallback, useRef, useState } from 'react';
import { resolveEnterTab } from '../../utils/appShellNavigation';

/**
 * Saídas da tela de início para o Hub. Entrar leva à aba escolhida em Configurações ("Tela ao entrar") e, sem ela,
 * deixa o app na aba em que abriu, que é a última usada. Os cartões da tela de início levam direto a um módulo.
 * Toda saída passa por `leave`: da segunda vez em diante, a tela de início só devolve a pessoa de onde ela estava.
 */
export function useSplashEntry(closeSplash: () => void, navigate: (tab: string) => void) {
  const hasEntered = useRef(false);
  const [returning, setReturning] = useState(false);

  /** Fecha a tela de início e segue para `next`. Devolve se era a primeira saída desde que o app abriu. */
  const leave = useCallback(
    (next?: () => void): boolean => {
      const isFirst = !hasEntered.current;
      hasEntered.current = true;
      setReturning(true);
      closeSplash();
      next?.();
      return isFirst;
    },
    [closeSplash]
  );

  const enter = useCallback(() => {
    if (!leave()) return;
    window.electronAPI
      ?.getSettings?.()
      .then((s) => {
        const tab = resolveEnterTab(s.startTab, s.disabledModules);
        if (tab) navigate(tab);
      })
      .catch(() => undefined);
  }, [leave, navigate]);

  const openTab = useCallback((tab: string) => void leave(() => navigate(tab)), [leave, navigate]);

  return { enter, openTab, leave, returning };
}
