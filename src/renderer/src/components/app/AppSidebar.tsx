import React, { useEffect, useState } from 'react';
import { Home, MessageSquareText } from 'lucide-react';
import { AppLogo } from '../AppLogo';
import type { NavThemeGroup } from '../header/headerNavConfig';
import { requestSupportModal } from '../support/supportBus';
import { SYSTEM_PAGES } from '../../utils/appPages';
import { useSidebarGroups } from '../../hooks/app/useSidebarGroups';
import { SideListCollapseButton, SideListExpandButton } from '../ui/SideList';
import { SidebarGroup } from './sidebar/SidebarGroup';
import { SidebarItem } from './sidebar/SidebarItem';

interface AppSidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenInBackground: (tab: string) => void;
  /** Grupos já filtrados pelos módulos ligados nas Configurações. */
  navGroups: NavThemeGroup[];
  onOpenWhatsNew?: () => void;
  /** Volta para a tela de início (a de boas-vindas). */
  onOpenHome?: () => void;
}

const COLLAPSED_KEY = 'devManager.sidebar.collapsed';

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Menu lateral com os módulos visíveis em grupos que abrem e fecham (só a partir de lg).
 * Recolhível numa faixa com um ícone por grupo, para devolver espaço às telas largas; a escolha fica salva nesta máquina.
 * Integrações, Configurações, Ajuda e Suporte ficam presos embaixo, fora da área que rola;
 * recolher fica no topo, no mesmo canto das listas laterais das telas (`SideListHeader`).
 */
export const AppSidebar: React.FC<AppSidebarProps> = ({ activeTab, setActiveTab, onOpenInBackground, navGroups, onOpenWhatsNew, onOpenHome }) => {
  const [appVersion, setAppVersion] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(readCollapsed);

  useEffect(() => {
    if (window.electronAPI?.getAppInfo) {
      window.electronAPI.getAppInfo().then((info) => setAppVersion(info.appVersion)).catch(() => {});
    }
  }, []);

  const { activeGroupId, isOpen, setGroupOpen } = useSidebarGroups(navGroups, activeTab);

  const toggle = (next = !collapsed) => {
    setCollapsed(next);
    try {
      localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0');
    } catch {
      // Sem localStorage a escolha vale só até fechar o app
    }
  };

  const toggleGroup = (groupId: string) => {
    // Recolhido, o ícone do grupo expande o menu já aberto nele
    if (collapsed) {
      toggle(false);
      setGroupOpen(groupId, true);
      return;
    }
    setGroupOpen(groupId, !isOpen(groupId));
  };

  return (
    <aside
      aria-label="Módulos"
      className={`hidden lg:flex flex-col shrink-0 min-h-0 bg-card border-r border-border/80 overflow-hidden transition-[width] duration-200 ${
        collapsed ? 'w-[60px]' : 'w-60'
      }`}
    >
      <div
        className={`flex items-center gap-2.5 h-14 shrink-0 border-b border-border/80 ${collapsed ? 'justify-center px-0' : 'pl-4 pr-2'}`}
      >
        <AppLogo size="sm" />
        {!collapsed && (
          <div className="flex flex-col min-w-0 mr-auto">
            <span className="text-sm font-extrabold tracking-tight text-foreground leading-tight">
              Hub <span className="text-primary">Manager</span>
            </span>
            <button
              type="button"
              onClick={onOpenWhatsNew}
              title="Ver as novidades desta versão e das anteriores"
              className="text-2xs font-mono text-muted-foreground hover:text-primary text-left cursor-pointer w-fit"
            >
              v{appVersion || '...'}
            </button>
          </div>
        )}
        {!collapsed && <SideListCollapseButton label="Recolher menu" onClick={() => toggle(true)} />}
      </div>
      {collapsed && (
        <div className="py-1.5 shrink-0 flex justify-center border-b border-border/80">
          <SideListExpandButton label="Expandir menu" onClick={() => toggle(false)} />
        </div>
      )}

      {/* Só a lista de módulos rola: em monitor baixo, o logo e o rodapé continuam sempre à vista */}
      <nav className="flex-1 min-h-0 overflow-y-auto px-2.5 py-3 space-y-0.5">
        {onOpenHome && (
          <div className="pb-2 mb-2 border-b border-border/80">
            <SidebarItem tourId="home" icon={Home} label="Início" shortcut="Alt+I" isActive={false} collapsed={collapsed} onClick={onOpenHome} />
          </div>
        )}
        {navGroups.map((group) => (
          <SidebarGroup
            key={group.id}
            group={group}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            onOpenInBackground={onOpenInBackground}
            isOpen={isOpen(group.id)}
            hasActive={activeGroupId === group.id}
            collapsed={collapsed}
            onToggle={() => toggleGroup(group.id)}
          />
        ))}
      </nav>

      <div className="px-2.5 py-2 shrink-0 border-t border-border/80 space-y-0.5">
        {SYSTEM_PAGES.map((page) => (
          <SidebarItem
            key={page.id}
            tourId={page.id === 'integrations' ? 'nav-integrations' : page.id}
            icon={page.icon}
            label={page.label}
            shortcut={page.shortcut}
            isActive={activeTab === page.id}
            collapsed={collapsed}
            onClick={() => setActiveTab(page.id)}
            onOpenInBackground={() => onOpenInBackground(page.id)}
          />
        ))}
        <SidebarItem
          icon={MessageSquareText}
          label="Suporte e feedback"
          isActive={false}
          collapsed={collapsed}
          onClick={() => requestSupportModal({ page: activeTab })}
        />
      </div>
    </aside>
  );
};
