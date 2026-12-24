import { useState, useEffect, useCallback } from 'react';
import { TOUR_STORAGE_KEY } from '../../components/onboarding/tourSteps';
import { WELCOME_STORAGE_KEY } from '../../components/onboarding/welcomeSteps';
import type { HelpCategory } from '../../components/help/helpSections';
import { LAST_TAB_STORAGE_KEY, resolveInitialTab } from '../../utils/appShellNavigation';
import { createHelpRequest, type HelpRequest } from '../../utils/helpRequest';

const getInitialTab = (): string => {
  try {
    const hasSeenOnboarding =
      window.localStorage.getItem(TOUR_STORAGE_KEY) || window.localStorage.getItem(WELCOME_STORAGE_KEY);
    return resolveInitialTab(!!hasSeenOnboarding, window.localStorage.getItem(LAST_TAB_STORAGE_KEY));
  } catch {
    return 'help';
  }
};

// Aba ativa, abas já visitadas (montagem preguiçosa), pedido à Ajuda e Quick Launcher.
export function useAppShellNavigation() {
  const [activeTab, setActiveTab] = useState<string>(getInitialTab);
  const [visitedTabs, setVisitedTabs] = useState<Set<string>>(() => new Set([getInitialTab()]));
  const [helpRequest, setHelpRequest] = useState<HelpRequest | null>(null);
  const [isQuickLauncherOpen, setIsQuickLauncherOpen] = useState<boolean>(false);

  useEffect(() => {
    setVisitedTabs((prev) => {
      if (prev.has(activeTab)) return prev;
      const next = new Set(prev);
      next.add(activeTab);
      return next;
    });
    try {
      window.localStorage.setItem(LAST_TAB_STORAGE_KEY, activeTab);
    } catch {
      // localStorage indisponível
    }
  }, [activeTab]);

  const navigateToHelp = useCallback((search?: string, category?: HelpCategory) => {
    const request = createHelpRequest(search, category);
    if (request) setHelpRequest(request);
    setActiveTab('help');
  }, []);

  return {
    activeTab,
    setActiveTab,
    visitedTabs,
    helpRequest,
    navigateToHelp,
    isQuickLauncherOpen,
    setIsQuickLauncherOpen
  };
}
