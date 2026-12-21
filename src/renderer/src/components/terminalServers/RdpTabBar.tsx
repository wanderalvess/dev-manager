import React, { type ReactNode } from 'react';
import { Maximize2, Minimize2, Power, RefreshCw, X } from 'lucide-react';
import type { RdpSession, RdpSessionStatus } from '../../../../shared/types';

interface RdpTabBarProps {
  tabs: RdpSession[];
  activeId: string | null;
  fullscreen: boolean;
  onSelect: (id: string) => void;
  onClose: (id: string) => void;
  onReconnect: (id: string) => void;
  onDisconnect: (id: string) => void;
  onToggleFullscreen: () => void;
  /** Ações extras à esquerda das da sessão (gravação). */
  extraActions?: ReactNode;
}

const DOT: Record<RdpSessionStatus, string> = {
  starting: 'bg-warning animate-pulse',
  connecting: 'bg-warning animate-pulse',
  connected: 'bg-success',
  disconnected: 'bg-muted-foreground/50'
};

const action =
  'p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-default focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring';

/** Abas das sessões abertas, com as ações da sessão ativa à direita (reconectar, desconectar, tela cheia). */
export const RdpTabBar: React.FC<RdpTabBarProps> = ({ tabs, activeId, fullscreen, onSelect, onClose, onReconnect, onDisconnect, onToggleFullscreen, extraActions }) => {
  const active = tabs.find((t) => t.id === activeId);
  const canDisconnect = active?.status === 'connected' || active?.status === 'connecting';
  return (
    <div className="flex items-stretch h-11 shrink-0 border-b border-border bg-card/60">
      <div role="tablist" aria-label="Sessões abertas" className="flex items-stretch min-w-0 flex-1 overflow-x-auto">
        {tabs.map((tab) => {
          const selected = tab.id === activeId;
          return (
            <div
              key={tab.id}
              className={`group flex items-center gap-2 pl-3 pr-1.5 max-w-56 min-w-32 border-r border-border/60 border-b-2 transition-colors ${
                selected ? 'bg-background border-b-primary' : 'border-b-transparent hover:bg-muted/50'
              }`}
            >
              <button
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => onSelect(tab.id)}
                className="flex items-center gap-2 min-w-0 flex-1 h-full text-left cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded"
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${DOT[tab.status]}`} aria-hidden />
                <span className={`text-xs truncate ${selected ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}>{tab.name}</span>
              </button>
              <button
                type="button"
                onClick={() => onClose(tab.id)}
                aria-label={`Fechar ${tab.name}`}
                title="Fechar aba"
                className="p-1 rounded-md text-muted-foreground opacity-60 group-hover:opacity-100 hover:bg-muted hover:text-foreground cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
      <div className="flex items-center gap-0.5 px-2 shrink-0">
        {extraActions}
        <button type="button" className={action} disabled={!active} onClick={() => active && onReconnect(active.id)} aria-label="Reconectar" title="Reconectar">
          <RefreshCw className="w-4 h-4" />
        </button>
        <button type="button" className={`${action} hover:text-danger`} disabled={!canDisconnect} onClick={() => active && onDisconnect(active.id)} aria-label="Desconectar" title="Desconectar">
          <Power className="w-4 h-4" />
        </button>
        <button type="button" className={action} onClick={onToggleFullscreen} aria-label={fullscreen ? 'Sair da tela cheia' : 'Tela cheia'} title={fullscreen ? 'Sair da tela cheia' : 'Tela cheia'}>
          {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
};
