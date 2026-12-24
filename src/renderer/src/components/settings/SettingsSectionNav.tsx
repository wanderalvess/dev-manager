import React from 'react';
import { Check } from 'lucide-react';
import { SETTINGS_SECTIONS, SETTINGS_SECTION_GROUPS, type SettingsTab } from './settingsSections';
import type { SectionStatus } from '../../utils/settingsSectionStatus';

interface SettingsSectionNavProps {
  activeTab: SettingsTab;
  onTabChange: (tab: SettingsTab) => void;
  statuses: Partial<Record<SettingsTab, SectionStatus>>;
  /** Nome da tela (`PageHeader`), no topo da coluna. */
  header: React.ReactNode;
  /** Busca nas configurações, logo abaixo do nome. */
  search: React.ReactNode;
}

const StatusMark: React.FC<{ status?: SectionStatus }> = ({ status }) => {
  if (!status) return null;
  if (status.kind === 'ok') return <Check aria-label="pronto" className="w-3.5 h-3.5 text-success shrink-0" />;
  if (status.kind === 'optional') return <span className="text-xs font-normal text-muted-foreground shrink-0">opcional</span>;
  return <span className="text-xs font-semibold text-warning shrink-0">falta {status.count}</span>;
};

/** Coluna da esquerda: nome da tela, busca e as seções, com a situação de cada uma. */
export const SettingsSectionNav: React.FC<SettingsSectionNavProps> = ({ activeTab, onTabChange, statuses, header, search }) => (
  <div className="w-full md:w-60 shrink-0 min-h-0 md:border-r border-border md:pr-4 flex flex-col gap-3">
    {header}
    <div data-tour="settings-search" className="shrink-0">
      {search}
    </div>

    <nav
      aria-label="Seções das Configurações"
      data-tour="settings-nav"
      className="flex md:flex-col gap-3 md:flex-1 min-h-0 overflow-x-auto md:overflow-x-hidden md:overflow-y-auto pb-1 md:pb-0"
    >
      {SETTINGS_SECTION_GROUPS.map((group) => (
        <div key={group.title ?? 'top'} className="space-y-0.5 shrink-0">
          {group.title && <div className="px-2.5 pb-1 text-xs font-medium text-muted-foreground">{group.title}</div>}
          {group.sections.map((id) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full h-8 flex items-center justify-between gap-2 rounded-lg px-2.5 text-left text-[13px] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
                  active ? 'bg-accent text-accent-foreground font-semibold' : 'text-foreground hover:bg-muted'
                }`}
              >
                {SETTINGS_SECTIONS[id].label}
                <StatusMark status={statuses[id]} />
              </button>
            );
          })}
        </div>
      ))}
    </nav>
  </div>
);
