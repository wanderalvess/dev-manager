import React from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { NavThemeGroup } from '../../header/headerNavConfig';
import { SidebarItem } from './SidebarItem';

interface SidebarGroupProps {
  group: NavThemeGroup;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenInBackground: (tab: string) => void;
  isOpen: boolean;
  /** A página ativa está neste grupo. */
  hasActive: boolean;
  /** Menu recolhido: o grupo vira só um ícone, que expande o menu. */
  collapsed: boolean;
  onToggle: () => void;
}

/** Grupo do menu lateral: abre e fecha como pasta. Ele não é uma página, então clicar não navega. */
export const SidebarGroup: React.FC<SidebarGroupProps> = ({ group, activeTab, setActiveTab, onOpenInBackground, isOpen, hasActive, collapsed, onToggle }) => {
  const Icon = group.icon;
  const showItems = isOpen && !collapsed;
  const itemsId = `nav-items-${group.id}`;
  const Chevron = isOpen ? ChevronDown : ChevronRight;
  // Com o grupo fechado, o destaque do papel escolhido sobe para o cabeçalho
  const recommended = !showItems && group.items.some((item) => item.recommended);

  return (
    <div data-tour={`nav-${group.id}`} className="space-y-0.5">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={showItems}
        aria-controls={showItems ? itemsId : undefined}
        aria-label={collapsed ? group.title : undefined}
        title={group.title + (recommended ? ' · tem página em destaque para o seu papel' : '')}
        className={`w-full h-[34px] flex items-center gap-2.5 rounded-lg text-left text-[13px] transition-colors cursor-pointer hover:bg-muted ${
          collapsed ? 'justify-center px-0' : 'px-2'
        } ${hasActive ? 'text-primary font-bold' : 'text-foreground font-semibold'}`}
      >
        <span className="w-[22px] h-[22px] shrink-0 rounded-md bg-primary/10 text-primary flex items-center justify-center">
          <Icon className="w-3.5 h-3.5" />
        </span>
        {!collapsed && <span className="truncate flex-1">{group.shortTitle}</span>}
        {recommended && !collapsed && <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />}
        {!collapsed && <Chevron aria-hidden="true" className="w-3.5 h-3.5 shrink-0 text-muted-foreground" />}
      </button>

      {showItems && (
        <div id={itemsId} className="pl-3 space-y-0.5">
          {group.items.map((item) => (
            <SidebarItem
              key={item.id}
              icon={item.icon}
              label={item.label}
              shortcut={item.shortcut}
              isActive={activeTab === item.id}
              collapsed={false}
              recommended={item.recommended}
              onClick={() => setActiveTab(item.id)}
              onOpenInBackground={() => onOpenInBackground(item.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
};
