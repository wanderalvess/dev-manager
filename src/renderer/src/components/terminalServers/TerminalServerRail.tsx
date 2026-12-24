import React from 'react';
import { Zap } from 'lucide-react';
import type { RdpSessionStatus, TerminalServer } from '../../../../shared/types';
import { rdpAddress, type ServerGroupView } from '../../../../shared/terminalServers';
import { serverShortName } from '../../utils/serverShortName';
import { RAIL_BUTTON, SideListRail } from '../ui/SideList';
import { RDP_STATUS_DOT } from './rdpStatusDot';

interface TerminalServerRailProps {
  views: ServerGroupView[];
  statusOf: (serverId: string) => RdpSessionStatus | undefined;
  selectedId: string | null;
  onSelect: (server: TerminalServer) => void;
  onConnect: (server: TerminalServer) => void;
  onNewServer: () => void;
  onQuickConnect?: () => void;
  onExpand: () => void;
}

/** Lista de conexões recolhida numa faixa: cada servidor vira um botão com a sigla do nome e o estado da sessão. */
export const TerminalServerRail: React.FC<TerminalServerRailProps> = ({ views, statusOf, selectedId, onSelect, onConnect, onNewServer, onQuickConnect, onExpand }) => (
  <SideListRail
    label="Conexões RDP"
    onExpand={onExpand}
    onNew={{ label: 'Nova conexão', onClick: onNewServer }}
    actions={
      onQuickConnect && (
        <button type="button" onClick={onQuickConnect} className={`${RAIL_BUTTON} text-muted-foreground hover:text-foreground hover:bg-muted`} aria-label="Conexão rápida" title="Conexão rápida: abre um servidor sem cadastrar">
          <Zap className="w-4 h-4" />
        </button>
      )
    }
  >
    <div className="flex-1 min-h-0 w-full overflow-y-auto py-2 flex flex-col items-center gap-1">
      {views.filter((v) => v.servers.length > 0).map(({ group, servers }, index) => (
        <React.Fragment key={group?.id ?? 'sem-grupo'}>
          {index > 0 && <div aria-hidden="true" className="w-7 shrink-0 my-1 border-t border-border" />}
          {servers.map((server) => {
            const status = statusOf(server.id);
            const dot = status ? RDP_STATUS_DOT[status] : null;
            const selected = selectedId === server.id;
            const label = [server.name, group?.name, dot?.label].filter(Boolean).join(' · ');
            return (
              <button
                key={server.id}
                type="button"
                aria-label={label}
                aria-current={selected ? 'true' : undefined}
                title={`${label}\n${rdpAddress(server)}\nDuplo clique conecta`}
                onClick={() => onSelect(server)}
                onDoubleClick={() => onConnect(server)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return;
                  e.preventDefault();
                  onConnect(server);
                }}
                className={`${RAIL_BUTTON} relative text-2xs font-bold ${
                  selected ? 'bg-primary/15 text-primary ring-1 ring-primary/30' : 'bg-muted text-foreground hover:bg-muted/60'
                }`}
              >
                {serverShortName(server.name)}
                {dot && <span aria-hidden="true" className={`absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full ${dot.className}`} />}
              </button>
            );
          })}
        </React.Fragment>
      ))}
    </div>
  </SideListRail>
);
