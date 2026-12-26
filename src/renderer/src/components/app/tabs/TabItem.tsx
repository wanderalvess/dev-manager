import React from 'react';
import { X } from 'lucide-react';
import type { TabInfo } from './tabInfo';
import { TabActivityDot } from './TabActivityDot';
import type { TabActivityKind } from '../../../utils/tabActivity';

interface TabItemProps {
  info: TabInfo;
  isActive: boolean;
  closable: boolean;
  activity: { kind: TabActivityKind; label: string } | null;
  onSelect: () => void;
  onClose: () => void;
  onMenu: (event: React.MouseEvent) => void;
  onDragStart: () => void;
  onDrop: () => void;
}

const MIDDLE_BUTTON = 1;

/** Uma orelha da faixa. A ativa emenda no conteúdo; rodinha fecha, botão direito abre o menu. */
export const TabItem: React.FC<TabItemProps> = ({ info, isActive, closable, activity, onSelect, onClose, onMenu, onDragStart, onDrop }) => {
  const Icon = info.icon;
  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        onDrop();
      }}
      onContextMenu={onMenu}
      // Sem isto a rodinha liga a rolagem automática do Chromium em vez de fechar
      onMouseDown={(e) => e.button === MIDDLE_BUTTON && e.preventDefault()}
      onAuxClick={(e) => e.button === MIDDLE_BUTTON && closable && onClose()}
      className={`flex items-center flex-[0_1_172px] min-w-[118px] rounded-t-lg border border-b-0 transition-colors ${
        isActive
          ? 'h-[35px] -mb-px bg-background border-border/80 shadow-[inset_0_2px_0_hsl(var(--primary))]'
          : 'h-[30px] mb-1 border-transparent hover:bg-card/60'
      }`}
    >
      <button
        type="button"
        role="tab"
        aria-selected={isActive}
        title={activity ? `${info.label}: ${activity.label}` : info.label}
        onClick={onSelect}
        className={`flex-1 min-w-0 h-full flex items-center gap-1.5 pl-2.5 pr-1 text-left text-xs cursor-pointer ${
          isActive ? 'text-foreground font-bold' : 'text-muted-foreground font-medium'
        }`}
      >
        <Icon aria-hidden="true" className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-primary' : ''}`} />
        <span className="truncate">{info.shortLabel}</span>
        {activity && <TabActivityDot activity={activity} />}
      </button>
      {closable && (
        <button
          type="button"
          aria-label={`Fechar ${info.label}`}
          title="Fechar aba"
          onClick={onClose}
          className="w-5 h-5 mr-1.5 shrink-0 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
        >
          <X className="w-3 h-3" />
        </button>
      )}
    </div>
  );
};
