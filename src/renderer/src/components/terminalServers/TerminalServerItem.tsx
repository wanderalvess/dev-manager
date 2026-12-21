import React from 'react';
import { KeyRound, Loader2, Monitor, Pencil, Play, Trash2 } from 'lucide-react';
import type { RdpSessionStatus, TerminalServer } from '../../../../shared/types';
import { rdpAddress, rdpUserName } from '../../../../shared/terminalServers';

interface TerminalServerItemProps {
  server: TerminalServer;
  /** Estado da sessão aberta deste servidor; ausente = sem sessão. */
  status?: RdpSessionStatus;
  selected: boolean;
  /** Abrindo no Área de Trabalho Remota do Windows (modo sem aba). */
  isLaunching: boolean;
  onSelect: (server: TerminalServer) => void;
  onConnect: (server: TerminalServer) => void;
  onEdit: (server: TerminalServer) => void;
  onDelete: (server: TerminalServer) => void;
}

const STATUS_DOT: Record<RdpSessionStatus, { className: string; label: string }> = {
  starting: { className: 'bg-warning animate-pulse', label: 'Abrindo' },
  connecting: { className: 'bg-warning animate-pulse', label: 'Conectando' },
  connected: { className: 'bg-success', label: 'Conectado' },
  disconnected: { className: 'bg-muted-foreground/50', label: 'Desconectado' }
};

const actionButton =
  'p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-background/80 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring';

/** Um servidor na lista lateral: clique seleciona (ou volta para a aba), duplo clique ou Enter conecta. */
export const TerminalServerItem: React.FC<TerminalServerItemProps> = ({ server, status, selected, isLaunching, onSelect, onConnect, onEdit, onDelete }) => {
  const user = rdpUserName(server);
  const dot = status ? STATUS_DOT[status] : null;
  return (
    <li>
      <div
        role="button"
        tabIndex={0}
        aria-current={selected ? 'true' : undefined}
        onClick={() => onSelect(server)}
        onDoubleClick={() => onConnect(server)}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === 'Enter') onConnect(server);
          if (e.key === ' ') {
            e.preventDefault();
            onSelect(server);
          }
        }}
        className={`group relative flex items-center gap-2.5 mx-2 px-2 py-1.5 rounded-lg cursor-pointer transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring ${
          selected ? 'bg-primary/10 ring-1 ring-primary/30' : 'hover:bg-muted/60'
        }`}
      >
        <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${selected ? 'bg-primary/15 text-primary' : 'bg-muted text-info'}`}>
          <Monitor className="w-4 h-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-foreground truncate">{server.name}</span>
            {server.hasPassword && (
              <span title="Senha salva" className="text-success shrink-0">
                <KeyRound className="w-3 h-3" />
              </span>
            )}
          </span>
          <span className="block text-2xs text-muted-foreground font-mono truncate" title={server.notes || undefined}>
            {rdpAddress(server)}
            {user ? ` · ${user}` : ''}
          </span>
        </span>
        {/* Ações aparecem ao passar o mouse ou focar; o ponto de estado some para dar lugar a elas */}
        <span className="hidden group-hover:flex group-focus-within:flex items-center shrink-0">
          <button type="button" className={actionButton} onClick={(e) => { e.stopPropagation(); onConnect(server); }} aria-label={`Conectar em ${server.name}`} title="Conectar">
            {isLaunching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
          </button>
          <button type="button" className={actionButton} onClick={(e) => { e.stopPropagation(); onEdit(server); }} aria-label={`Editar ${server.name}`} title="Editar">
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button type="button" className={`${actionButton} hover:text-danger`} onClick={(e) => { e.stopPropagation(); onDelete(server); }} aria-label={`Apagar ${server.name}`} title="Apagar">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </span>
        {dot && (
          <span className="shrink-0 group-hover:hidden group-focus-within:hidden" title={dot.label} role="img" aria-label={dot.label}>
            <span className={`block w-2 h-2 rounded-full ${dot.className}`} />
          </span>
        )}
      </div>
    </li>
  );
};
