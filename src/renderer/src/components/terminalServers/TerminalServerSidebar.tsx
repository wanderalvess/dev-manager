import React, { useState } from 'react';
import { ChevronDown, ChevronRight, ChevronsLeft, FileUp, FolderPlus, Pencil, Plus, Search, Trash2, Zap } from 'lucide-react';
import type { RdpSessionStatus, TerminalServer, TerminalServerGroup } from '../../../../shared/types';
import type { ServerGroupView } from '../../../../shared/terminalServers';
import { TerminalServerItem } from './TerminalServerItem';
import { TerminalServerRail } from './TerminalServerRail';
import { LoadState } from '../ui/LoadState';
import { useRdpListCollapsed } from '../../hooks/terminalServers/useRdpListCollapsed';

interface TerminalServerSidebarProps {
  views: ServerGroupView[];
  /** Há algum servidor ou grupo cadastrado (sem filtro)? */
  hasAny: boolean;
  loading: boolean;
  loadError: string | null;
  onRetryLoad: () => void;
  query: string;
  onQuery: (query: string) => void;
  statusOf: (serverId: string) => RdpSessionStatus | undefined;
  selectedId: string | null;
  launchingId: string | null;
  onSelect: (server: TerminalServer) => void;
  onConnect: (server: TerminalServer) => void;
  onEdit: (server: TerminalServer) => void;
  onDelete: (server: TerminalServer) => void;
  onNewServer: (groupId?: string) => void;
  onNewGroup: () => void;
  /** Abrir uma sessão sem cadastrar; ausente onde não há sessão embutida. */
  onQuickConnect?: () => void;
  /** Criar um servidor a partir de um arquivo .rdp; ausente fora do app desktop. */
  onImport?: () => void;
  onEditGroup: (group: TerminalServerGroup) => void;
  onDeleteGroup: (group: TerminalServerGroup) => void;
}

const iconButton =
  'p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring';

/** Lista lateral de conexões, em grupos recolhíveis, com busca e criação. Recolhe numa faixa estreita. */
export const TerminalServerSidebar: React.FC<TerminalServerSidebarProps> = ({
  views, hasAny, loading, loadError, onRetryLoad, query, onQuery, statusOf, selectedId, launchingId, onSelect, onConnect, onEdit, onDelete, onNewServer, onNewGroup, onQuickConnect, onImport, onEditGroup, onDeleteGroup
}) => {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [railed, setRailed] = useRdpListCollapsed();
  const searching = query.trim() !== '';
  const toggle = (key: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  if (railed) {
    return (
      <TerminalServerRail
        views={views}
        statusOf={statusOf}
        selectedId={selectedId}
        onSelect={onSelect}
        onConnect={onConnect}
        onNewServer={() => onNewServer()}
        onQuickConnect={onQuickConnect}
        onExpand={() => setRailed(false)}
      />
    );
  }

  return (
    <aside className="w-72 shrink-0 flex flex-col min-h-0 border-r border-border bg-card/50" aria-label="Conexões RDP">
      <div className="px-3 pt-3 pb-2 space-y-2.5">
        <div className="flex items-center gap-2">
          <h2 className="mr-auto text-sm font-bold text-foreground">Conexões</h2>
          <button type="button" onClick={() => onNewServer()} className="px-2.5 py-1.5 bg-primary text-primary-foreground hover:bg-primary/90 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Nova
          </button>
          {onQuickConnect && (
            <button type="button" onClick={onQuickConnect} className={iconButton} aria-label="Conexão rápida" title="Conexão rápida: abre um servidor sem cadastrar">
              <Zap className="w-4 h-4" />
            </button>
          )}
          {onImport && (
            <button type="button" onClick={onImport} className={iconButton} aria-label="Importar conexão de um arquivo .rdp" title="Importar conexão de um arquivo .rdp">
              <FileUp className="w-4 h-4" />
            </button>
          )}
          <button type="button" onClick={onNewGroup} className={iconButton} aria-label="Novo grupo de servidores" title="Novo grupo de servidores">
            <FolderPlus className="w-4 h-4" />
          </button>
        </div>
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Buscar conexões"
            aria-label="Buscar conexões"
            className="w-full pl-8 pr-2.5 py-1.5 bg-background border border-input rounded-lg text-xs text-foreground placeholder-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring"
          />
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto pb-3">
        <LoadState
          loading={loading}
          error={loadError}
          errorTitle="Não consegui carregar os servidores"
          onRetry={onRetryLoad}
          isEmpty={!hasAny}
          empty={<p className="mx-3 mt-2 text-xs text-muted-foreground leading-relaxed">As conexões cadastradas aparecem aqui.</p>}
        />
        {hasAny && searching && views.length === 0 && <p className="mx-3 mt-2 text-2xs text-muted-foreground">Nada encontrado para &quot;{query}&quot;.</p>}
        {views.map(({ group, servers }) => {
          const key = group?.id ?? 'sem-grupo';
          const isCollapsed = !searching && collapsed.has(key);
          return (
            <section key={key} className="mt-1">
              <div className="group/header flex items-center gap-1 px-2 py-1">
                <button type="button" onClick={() => toggle(key)} aria-expanded={!isCollapsed} className="flex items-center gap-1.5 min-w-0 flex-1 text-left rounded-md px-1 py-0.5 hover:bg-muted/60 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
                  {isCollapsed ? <ChevronRight className="w-3.5 h-3.5 text-muted-foreground shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground shrink-0" />}
                  <span className="text-xs font-bold text-foreground truncate">{group?.name ?? 'Sem grupo'}</span>
                  <span className="text-2xs text-muted-foreground ml-auto pl-2 tabular-nums">{servers.length}</span>
                </button>
                {group && (
                  <span className="hidden group-hover/header:flex group-focus-within/header:flex items-center shrink-0">
                    <button type="button" className={iconButton} onClick={() => onNewServer(group.id)} aria-label={`Novo servidor em ${group.name}`} title="Novo servidor neste grupo"><Plus className="w-3.5 h-3.5" /></button>
                    <button type="button" className={iconButton} onClick={() => onEditGroup(group)} aria-label={`Renomear ${group.name}`} title="Renomear grupo"><Pencil className="w-3.5 h-3.5" /></button>
                    <button type="button" className={`${iconButton} hover:text-danger`} onClick={() => onDeleteGroup(group)} aria-label={`Apagar ${group.name}`} title="Apagar grupo"><Trash2 className="w-3.5 h-3.5" /></button>
                  </span>
                )}
              </div>
              {!isCollapsed &&
                (servers.length === 0 ? (
                  <p className="px-5 py-1 text-2xs text-muted-foreground">Grupo vazio.</p>
                ) : (
                  <ul className="space-y-0.5">
                    {servers.map((server) => (
                      <TerminalServerItem
                        key={server.id}
                        server={server}
                        status={statusOf(server.id)}
                        selected={selectedId === server.id}
                        isLaunching={launchingId === server.id}
                        onSelect={onSelect}
                        onConnect={onConnect}
                        onEdit={onEdit}
                        onDelete={onDelete}
                      />
                    ))}
                  </ul>
                ))}
            </section>
          );
        })}
      </div>

      <div className="px-2.5 py-2 shrink-0 border-t border-border">
        <button
          type="button"
          onClick={() => {
            // A faixa não tem busca: sem limpar, ela mostraria só o que foi filtrado
            onQuery('');
            setRailed(true);
          }}
          aria-expanded
          className="w-full h-8 flex items-center justify-center gap-2 rounded-lg border border-border text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronsLeft className="w-4 h-4" />
          <span>Recolher lista</span>
        </button>
      </div>
    </aside>
  );
};
