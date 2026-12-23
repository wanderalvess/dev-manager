import { useCallback, useState } from 'react';
import { ENV_VIEW_STORAGE_KEY, LEGACY_ENV_STORAGE_KEY, readEnvView, type WinthorEnvView } from '../../utils/winthorEnvChoice';

/** Qual ambiente a tela Ambiente WinThor mostra (Local, Docker ou os dois). null até a primeira escolha. */
export function useWinthorEnvView() {
  const [view, setViewState] = useState<WinthorEnvView | null>(() => readEnvView(localStorage));
  const setView = useCallback((next: WinthorEnvView) => {
    localStorage.setItem(ENV_VIEW_STORAGE_KEY, next);
    localStorage.removeItem(LEGACY_ENV_STORAGE_KEY);
    setViewState(next);
  }, []);
  return { view, setView };
}
