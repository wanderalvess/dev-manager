import React, { useEffect, useState } from 'react';
import { ChevronsLeft, ChevronsRight, Home, MessageSquareText, Plug, Settings, type LucideIcon } from 'lucide-react';
import { AppLogo } from '../AppLogo';
import type { NavThemeGroup } from '../header/headerNavConfig';
import { requestSupportModal } from '../support/supportBus';

interface AppSidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  /** Grupos já filtrados pelos módulos ligados em Configurações → Módulos. */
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

interface SidebarItemProps {
  icon: LucideIcon;
  label: string;
  shortcut?: string;
  isActive: boolean;
  collapsed: boolean;
  /** Módulo em destaque para o papel escolhido (Dev/QA). */
  recommended?: boolean;
  onClick: () => void;
}

const SidebarItem: React.FC<SidebarItemProps> = ({ icon: Icon, label, shortcut, isActive, collapsed, recommended, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-current={isActive ? 'page' : undefined}
    // Recolhido, o nome vai para o tooltip e para o leitor de tela
    aria-label={collapsed ? label : undefined}
    title={(shortcut ? `${label} (${shortcut})` : label) + (recommended ? ' · em destaque para o seu papel' : '')}
    className={`group w-full h-8 flex items-center gap-2.5 rounded-lg text-left text-[13px] transition-colors cursor-pointer ${
      collapsed ? 'justify-center px-0' : 'px-2.5'
    } ${isActive ? 'bg-accent text-accent-foreground font-semibold' : 'text-foreground hover:bg-muted'}`}
  >
    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-accent-foreground' : 'text-muted-foreground'}`} />
    {!collapsed && <span className="truncate flex-1">{label}</span>}
    {recommended && <span aria-label="Em destaque para o seu papel" className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />}
    {/* O atalho só aparece no item sob o mouse ou em foco: fixo, cortava nomes como "Catálogo de Rotinas" */}
    {!collapsed && shortcut && (
      <span className="hidden group-hover:inline group-focus-visible:inline text-2xs font-mono text-muted-foreground shrink-0">{shortcut}</span>
    )}
  </button>
);

/**
 * Menu lateral com todos os módulos visíveis, agrupados como no antigo menu do cabeçalho (só a partir de lg).
 * Recolhível numa faixa de ícones para devolver espaço às telas largas; a escolha fica salva nesta máquina.
 * Suporte e feedback e o botão de recolher ficam presos embaixo, fora da área que rola, para não sumir em monitor de pouca altura.
 */
export const AppSidebar: React.FC<AppSidebarProps> = ({ activeTab, setActiveTab, navGroups, onOpenWhatsNew, onOpenHome }) => {
  const [appVersion, setAppVersion] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(readCollapsed);

  useEffect(() => {
    if (window.electronAPI?.getAppInfo) {
      window.electronAPI.getAppInfo().then((info) => setAppVersion(info.appVersion)).catch(() => {});
    }
  }, []);

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0');
    } catch {
      // Sem localStorage a escolha vale só até fechar o app
    }
  };

  return (
    <aside
      aria-label="Módulos"
      className={`hidden lg:flex flex-col shrink-0 min-h-0 bg-card border-r border-border/80 overflow-hidden transition-[width] duration-200 ${
        collapsed ? 'w-[60px]' : 'w-60'
      }`}
    >
      <div
        className={`flex items-center gap-2.5 h-14 shrink-0 border-b border-border/80 ${collapsed ? 'justify-center px-0' : 'px-4'}`}
      >
        <AppLogo size="sm" showStatusDot />
        {!collapsed && (
          <div className="flex flex-col min-w-0">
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
      </div>

      {/* Só a lista de módulos rola: em monitor baixo, o logo e o botão de recolher continuam sempre à vista */}
      <nav className="flex-1 min-h-0 overflow-y-auto px-2.5 py-3 space-y-3">
        {onOpenHome && (
          <div className="space-y-0.5">
            <SidebarItem icon={Home} label="Início" shortcut="Alt+I" isActive={false} collapsed={collapsed} onClick={onOpenHome} />
          </div>
        )}
        {navGroups.map((group) => (
          <div key={group.id} data-tour={`nav-${group.id}`} className="space-y-0.5">
            {collapsed ? (
              <div aria-hidden="true" className="mx-auto mb-1 w-7 border-t border-border/80" />
            ) : (
              <div className="px-2.5 pb-1 text-xs font-medium text-muted-foreground">{group.shortTitle}</div>
            )}
            {group.items.map((item) => (
              <SidebarItem
                key={item.id}
                icon={item.icon}
                label={item.label}
                shortcut={item.shortcut}
                isActive={activeTab === item.id}
                collapsed={collapsed}
                recommended={item.recommended}
                onClick={() => setActiveTab(item.id)}
              />
            ))}
          </div>
        ))}
        <div data-tour="nav-integrations" className="pt-2 border-t border-border/80 space-y-0.5">
          <SidebarItem
            icon={Plug}
            label="Integrações"
            isActive={activeTab === 'integrations'}
            collapsed={collapsed}
            onClick={() => setActiveTab('integrations')}
          />
          <SidebarItem
            icon={Settings}
            label="Configurações"
            isActive={activeTab === 'settings'}
            collapsed={collapsed}
            onClick={() => setActiveTab('settings')}
          />
        </div>
      </nav>

      <div className="px-2.5 py-2 shrink-0 border-t border-border/80 space-y-1.5">
        <SidebarItem
          icon={MessageSquareText}
          label="Suporte e feedback"
          isActive={false}
          collapsed={collapsed}
          onClick={() => requestSupportModal({ page: activeTab })}
        />
        <button
          type="button"
          onClick={toggle}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
          title={collapsed ? 'Expandir menu' : 'Recolher menu'}
          className="w-full h-8 flex items-center justify-center gap-2 rounded-lg border border-border/80 text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
        >
          {collapsed ? <ChevronsRight className="w-4 h-4" /> : <ChevronsLeft className="w-4 h-4" />}
          {!collapsed && <span>Recolher menu</span>}
        </button>
      </div>
    </aside>
  );
};
