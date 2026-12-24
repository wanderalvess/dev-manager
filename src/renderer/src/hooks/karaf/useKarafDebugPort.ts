import { useEffect, useState } from 'react';
import { getKarafDebugPort } from '../../utils/karafStopPlan';

/** Porta de debug configurada, relida cada vez que a tela abre; `null` até a leitura terminar. */
export function useKarafDebugPort(isOpen: boolean): number | null {
  const [port, setPort] = useState<number | null>(null);

  useEffect(() => {
    if (!isOpen || !window.electronAPI?.getSettings) return;
    let cancelled = false;
    window.electronAPI
      .getSettings()
      .then((settings) => {
        if (!cancelled) setPort(getKarafDebugPort(settings));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  return port;
}
