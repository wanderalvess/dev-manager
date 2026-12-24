import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface SidebarItemProps {
  icon: LucideIcon;
  label: string;
  shortcut?: string;
  isActive: boolean;
  collapsed: boolean;
  /** Módulo em destaque para o papel escolhido (Dev/QA). */
  recommended?: boolean;
  onClick: () => void;
  /** Ctrl+clique (Cmd no Mac): abre a página em outra aba sem sair da atual. */
  onOpenInBackground?: () => void;
  /** `data-tour`, quando o tour do Hub aponta para este item. */
  tourId?: string;
}

/** Uma linha do menu lateral: leva a uma página ou dispara uma ação. */
export const SidebarItem: React.FC<SidebarItemProps> = ({ icon: Icon, label, shortcut, isActive, collapsed, recommended, onClick, onOpenInBackground, tourId }) => (
  <button
    type="button"
    data-tour={tourId}
    onClick={(e) => (onOpenInBackground && (e.ctrlKey || e.metaKey) ? onOpenInBackground() : onClick())}
    aria-current={isActive ? 'page' : undefined}
    // Recolhido, o nome vai para o tooltip e para o leitor de tela
    aria-label={collapsed ? label : undefined}
    title={(shortcut ? `${label} (${shortcut})` : label) + (recommended ? ' · em destaque para o seu papel' : '')}
    className={`group w-full h-8 shrink-0 flex items-center gap-2.5 rounded-lg text-left text-[13px] transition-colors cursor-pointer ${
      collapsed ? 'justify-center px-0' : 'px-2.5'
    } ${isActive ? 'bg-primary text-primary-foreground font-semibold' : 'text-foreground hover:bg-muted'}`}
  >
    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-primary-foreground' : 'text-muted-foreground'}`} />
    {!collapsed && <span className="truncate flex-1">{label}</span>}
    {recommended && (
      <span
        aria-label="Em destaque para o seu papel"
        className={`w-1.5 h-1.5 rounded-full shrink-0 ${isActive ? 'bg-primary-foreground' : 'bg-primary'}`}
      />
    )}
    {/* O atalho só aparece no item sob o mouse ou em foco: fixo, cortava nomes como "Catálogo de Rotinas" */}
    {!collapsed && shortcut && (
      <span
        className={`hidden group-hover:inline group-focus-visible:inline text-2xs font-mono shrink-0 ${
          isActive ? 'text-primary-foreground' : 'text-muted-foreground'
        }`}
      >
        {shortcut}
      </span>
    )}
  </button>
);
