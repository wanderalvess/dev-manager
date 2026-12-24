import { useEffect, useRef } from 'react';
import { countOpenModals } from '../../components/ui/Modal';
import { resolveGlobalShortcut } from '../../utils/appShellNavigation';

interface GlobalShortcutParams {
  navigate: (tab: string) => void;
  /** Sai da tela de início para um módulo. */
  leaveHomeTo: (tab: string) => void;
  openHome: () => void;
  toggleLauncher: () => void;
  isLauncherOpen: boolean;
  isSplashOpen: boolean;
  isNewUser: boolean;
}

/** As telas visitadas ficam montadas e escondidas: só conta o tour que está mesmo na tela. */
const isTourVisible = (): boolean =>
  Array.from(document.querySelectorAll('[data-tour-overlay]')).some((el) => el.getClientRects().length > 0);

// Atalhos globais (Alt+0..9, Alt+Q, Alt+H, Alt+I e Ctrl+K). Regras em utils/appShellNavigation.ts.
export function useGlobalShortcuts(params: GlobalShortcutParams): void {
  const paramsRef = useRef(params);
  useEffect(() => {
    paramsRef.current = params;
  });
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const { navigate, leaveHomeTo, openHome, toggleLauncher, ...state } = paramsRef.current;
      const action = resolveGlobalShortcut(e, { ...state, openModals: countOpenModals(), isTourVisible: isTourVisible() });
      if (!action) return;
      e.preventDefault();
      if (action.kind === 'launcher') toggleLauncher();
      else if (action.kind === 'home') openHome();
      else if (state.isSplashOpen) leaveHomeTo(action.tab);
      else navigate(action.tab);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
}
