import React from 'react';
import { KeyRound, Loader2, Monitor, Pencil, Trash2 } from 'lucide-react';
import type { TerminalServer } from '../../../../shared/types';
import { rdpAddress, rdpUserName } from '../../../../shared/terminalServers';

interface TerminalServerRowProps {
  server: TerminalServer;
  isConnecting: boolean;
  onConnect: (server: TerminalServer) => void;
  onEdit: (server: TerminalServer) => void;
  onDelete: (server: TerminalServer) => void;
}

const iconButton =
  'p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer';

/** Um servidor da lista: duplo clique ou o botão Conectar abre o mstsc com o login salvo. */
export const TerminalServerRow: React.FC<TerminalServerRowProps> = ({ server, isConnecting, onConnect, onEdit, onDelete }) => {
  const user = rdpUserName(server);
  return (
    <li
      className="px-3 py-2 flex items-center gap-3 hover:bg-muted/40 transition-colors"
      onDoubleClick={() => onConnect(server)}
    >
      <Monitor className="w-4 h-4 text-info shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-foreground truncate">{server.name}</p>
        <p className="text-2xs text-muted-foreground font-mono truncate">
          {rdpAddress(server)}
          {user ? ` · ${user}` : ''}
          {server.notes ? ` · ${server.notes}` : ''}
        </p>
      </div>
      {server.hasPassword && (
        <span title="Senha salva" className="text-success shrink-0">
          <KeyRound className="w-3.5 h-3.5" />
        </span>
      )}
      <button
        type="button"
        onClick={() => onConnect(server)}
        disabled={isConnecting}
        className="px-3 py-1.5 bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
      >
        {isConnecting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Monitor className="w-3.5 h-3.5" />}
        Conectar
      </button>
      <button type="button" className={iconButton} onClick={() => onEdit(server)} aria-label={`Editar ${server.name}`} title="Editar">
        <Pencil className="w-3.5 h-3.5" />
      </button>
      <button type="button" className={iconButton} onClick={() => onDelete(server)} aria-label={`Apagar ${server.name}`} title="Apagar">
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </li>
  );
};
