import { useEffect } from 'react';
import { isQuickLauncherToggle, resolveAltShortcutTab } from '../../utils/appShellNavigation';

// Atalhos globais (Alt+0..9, Alt+Q e Ctrl+K). Tabela em utils/appShellNavigation.ts.
export function useGlobalShortcuts(
  setActiveTab: (tab: string) => void,
  setIsQuickLauncherOpen: React.Dispatch<React.SetStateAction<boolean>>,
  openHome?: () => void
): void {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isQuickLauncherToggle(e)) {
        e.preventDefault();
        setIsQuickLauncherOpen((prev) => !prev);
        return;
      }
      if (openHome && e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        openHome();
        return;
      }
      const tab = resolveAltShortcutTab(e);
      if (tab) setActiveTab(tab);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setActiveTab, setIsQuickLauncherOpen, openHome]);
}
