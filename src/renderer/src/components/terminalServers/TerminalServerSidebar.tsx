import React, { useState } from 'react';
import { ChevronDown, ChevronRight, FileUp, FolderPlus, Pencil, Plus, Trash2, Zap } from 'lucide-react';
import type { RdpSessionStatus, TerminalServer, TerminalServerGroup } from '../../../../shared/types';
import type { ServerGroupView } from '../../../../shared/terminalServers';
import { TerminalServerItem } from './TerminalServerItem';
import { TerminalServerRail } from './TerminalServerRail';
import { LoadState } from '../ui/LoadState';
import { SideListAction, SideListHeader, SideListSearch } from '../ui/SideList';
import { useSideListCollapsed } from '../../hooks/app/useSideListCollapsed';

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
  const [railed, setRailed] = useSideListCollapsed('rdp');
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
    <aside className="w-72 shrink-0 flex flex-col min-h-0 border-r border-border bg-card" aria-label="Conexões RDP">
      <SideListHeader
        title="Conexões"
        onNew={{ label: 'Nova conexão', onClick: () => onNewServer() }}
        actions={
          <>
            {onQuickConnect && <SideListAction label="Conexão rápida" title="Conexão rápida: abre um servidor sem cadastrar" icon={<Zap />} onClick={onQuickConnect} />}
            {onImport && <SideListAction label="Importar conexão de um arquivo .rdp" icon={<FileUp />} onClick={onImport} />}
            <SideListAction label="Novo grupo de servidores" icon={<FolderPlus />} onClick={onNewGroup} />
          </>
        }
        onCollapse={() => {
          // A faixa não tem busca: sem limpar, ela mostraria só o que foi filtrado
          onQuery('');
          setRailed(true);
        }}
      />
      <div className="p-2 shrink-0 border-b border-border">
        <SideListSearch value={query} onChange={onQuery} placeholder="Buscar conexões" />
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
    </aside>
  );
};
