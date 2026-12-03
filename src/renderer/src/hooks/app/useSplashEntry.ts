import { useCallback, useRef, useState } from 'react';
import { resolveEnterTab } from '../../utils/appShellNavigation';

/**
 * Saídas da tela de início para o Hub. Entrar leva à aba escolhida em Configurações (Aparência → Tela ao entrar) e, sem
 * ela, deixa o app na aba em que abriu, que é a última usada. Os cartões da tela de início levam direto a um módulo.
 */
export function useSplashEntry(closeSplash: () => void, navigate: (tab: string) => void) {
  // Depois da primeira entrada, a tela de início reaberta (botão Início ou descanso) só devolve a pessoa de onde ela estava.
  const hasEntered = useRef(false);
  const [returning, setReturning] = useState(false);
  const enter = useCallback(() => {
    closeSplash();
    if (hasEntered.current) return;
    hasEntered.current = true;
    setReturning(true);
    window.electronAPI
      ?.getSettings?.()
      .then((s) => {
        const tab = resolveEnterTab(s.startTab, s.disabledModules);
        if (tab) navigate(tab);
      })
      .catch(() => undefined);
  }, [closeSplash, navigate]);

  const openTab = useCallback(
    (tab: string) => {
      closeSplash();
      navigate(tab);
    },
    [closeSplash, navigate]
  );

  return { enter, openTab, returning };
}
