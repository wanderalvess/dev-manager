import React, { useRef } from 'react';
import { Boxes, Database, FolderCog, type LucideIcon } from 'lucide-react';
import type { RoutinesArea } from '../../utils/routinesDeepLink';

interface RoutinesAreaTabsProps {
  area: RoutinesArea;
  onChange: (area: RoutinesArea) => void;
  /** O número de cada área; ausente enquanto ela não foi consultada. */
  info: Partial<Record<RoutinesArea, { text: string; attention?: boolean }>>;
}

const TABS: { id: RoutinesArea; label: string; writes: string; Icon: LucideIcon }[] = [
  { id: 'routines', label: 'Rotinas', writes: 'Grava na pasta das rotinas', Icon: FolderCog },
  { id: 'objects', label: 'Objetos de banco (814)', writes: 'Grava no banco do WTA', Icon: Database },
  { id: 'services', label: 'Serviços (801)', writes: 'Grava no Karaf do WTA', Icon: Boxes }
];

export const areaTabId = (area: RoutinesArea) => `routines-tab-${area}`;
export const areaPanelId = (area: RoutinesArea) => `routines-panel-${area}`;

/** As três áreas da tela, cada uma dizendo onde grava: é o que muda o risco de atualizar. */
export const RoutinesAreaTabs: React.FC<RoutinesAreaTabsProps> = ({ area, onChange, info }) => {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (index + step + TABS.length) % TABS.length;
    refs.current[next]?.focus();
    onChange(TABS[next].id);
  };

  return (
    <div role="tablist" aria-label="Áreas da tela Rotinas" data-tour="areas-rotinas" className="@container grid grid-cols-3 shrink-0 overflow-hidden rounded-xl border border-border bg-card divide-x divide-border">
      {TABS.map(({ id, label, writes, Icon }, index) => {
        const active = id === area;
        const count = info[id];
        return (
          <button
            key={id}
            ref={(el) => {
              refs.current[index] = el;
            }}
            id={areaTabId(id)}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={areaPanelId(id)}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(id)}
            onKeyDown={(e) => onKeyDown(e, index)}
            className={`flex items-center gap-3 px-4 py-2.5 text-left border-b-[3px] cursor-pointer transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
              active ? 'border-b-primary bg-primary/10' : 'border-b-transparent hover:bg-muted/50'
            }`}
          >
            <Icon className={`w-6 h-6 shrink-0 ${active ? 'text-primary' : 'text-muted-foreground'}`} strokeWidth={1.6} />
            <span className="min-w-0 flex-1 flex flex-col @4xl:flex-row @4xl:items-center @4xl:gap-3">
              <span className="min-w-0 @4xl:flex-1">
                <span className="block truncate text-[15px] font-semibold text-foreground">{label}</span>
                <span className="block truncate text-xs text-muted-foreground">{writes}</span>
              </span>
              {count && <span className={`shrink-0 text-xs @4xl:text-[13px] font-semibold ${count.attention ? 'text-warning' : 'text-foreground'}`}>{count.text}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
};
