import { useCallback, useEffect, useState } from 'react';
import { findGroupIdOfTab, isGroupOpen, parseOpenGroups, type OpenGroups } from '../../utils/sidebarGroups';
import type { NavThemeGroup } from '../../components/header/headerNavConfig';

const OPEN_GROUPS_KEY = 'devManager.sidebar.openGroups';

function readOpenGroups(): OpenGroups {
  try {
    return parseOpenGroups(localStorage.getItem(OPEN_GROUPS_KEY));
  } catch {
    return {};
  }
}

/** Grupos abertos do menu lateral; a escolha fica salva nesta máquina. */
export function useSidebarGroups(groups: NavThemeGroup[], activeTab: string) {
  const [open, setOpen] = useState(readOpenGroups);
  const activeGroupId = findGroupIdOfTab(groups, activeTab);

  // Abre o grupo da página a cada navegação (atalho, Ctrl+K, link). Fechado à mão, continua fechado até navegar de novo.
  useEffect(() => {
    if (!activeGroupId) return;
    setOpen((prev) => (prev[activeGroupId] ? prev : { ...prev, [activeGroupId]: true }));
  }, [activeTab, activeGroupId]);

  useEffect(() => {
    try {
      localStorage.setItem(OPEN_GROUPS_KEY, JSON.stringify(open));
    } catch {
      // Sem localStorage a escolha vale só até fechar o app
    }
  }, [open]);

  const isOpen = useCallback((groupId: string) => isGroupOpen(open, groupId), [open]);
  const setGroupOpen = useCallback((groupId: string, value: boolean) => setOpen((prev) => ({ ...prev, [groupId]: value })), []);

  return { activeGroupId, isOpen, setGroupOpen };
}
