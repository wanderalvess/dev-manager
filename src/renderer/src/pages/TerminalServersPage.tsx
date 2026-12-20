import React, { useMemo, useState } from 'react';
import { FolderPlus, Monitor, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { TerminalServer, TerminalServerGroup } from '../../../shared/types';
import { groupServers, searchServers } from '../../../shared/terminalServers';
import { useTerminalServers } from '../hooks/terminalServers/useTerminalServers';
import { requestConfirm } from '../components/ui/confirmService';
import { TerminalServerRow } from '../components/terminalServers/TerminalServerRow';
import { TerminalServerModal } from '../components/terminalServers/TerminalServerModal';
import { TerminalGroupModal } from '../components/terminalServers/TerminalGroupModal';

type ServerDialog = { server?: TerminalServer; groupId?: string } | null;
type GroupDialog = { group?: TerminalServerGroup } | null;

/** Servidores de Terminal Server (RDP) em grupos, com login salvo e abertura com um clique. */
export const TerminalServersPage: React.FC = () => {
  const data = useTerminalServers();
  const [query, setQuery] = useState('');
  const [serverDialog, setServerDialog] = useState<ServerDialog>(null);
  const [groupDialog, setGroupDialog] = useState<GroupDialog>(null);

  const views = useMemo(() => groupServers(searchServers(data.servers, query), data.groups), [data.servers, data.groups, query]);
  // Com busca ativa, só os grupos que tiveram resposta; sem busca, mostra também os grupos vazios para receber servidores
  const visible = query.trim() ? views.filter((v) => v.servers.length > 0) : views;

  const confirmDeleteServer = async (server: TerminalServer) => {
    const ok = await requestConfirm({ title: 'Apagar servidor', message: `Apagar "${server.name}" da lista? A senha salva dele também é apagada.`, tone: 'danger', confirmLabel: 'Apagar' });
    if (ok) await data.deleteServer(server.id);
  };

  const confirmDeleteGroup = async (group: TerminalServerGroup) => {
    const ok = await requestConfirm({ title: 'Apagar grupo', message: `Apagar o grupo "${group.name}"? Os servidores dele não são apagados: passam para "Sem grupo".`, tone: 'danger', confirmLabel: 'Apagar grupo' });
    if (ok) await data.deleteGroup(group.id);
  };

  return (
    <div className="p-5 space-y-4 max-w-5xl mx-auto w-full">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
            <Monitor className="w-5 h-5 text-info" /> Servidores (RDP)
          </h2>
          <p className="text-2xs text-muted-foreground">Terminal Server em grupos, com login salvo. Duplo clique ou Conectar abre o Área de Trabalho Remota.</p>
        </div>
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar servidor"
            aria-label="Buscar servidor"
            className="pl-8 pr-3 py-2 w-56 bg-card border border-input rounded-xl text-xs text-foreground placeholder-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring"
          />
        </div>
        <button type="button" onClick={() => setGroupDialog({})} className="px-3 py-2 rounded-xl text-xs font-bold border border-border hover:bg-muted flex items-center gap-1.5 cursor-pointer">
          <FolderPlus className="w-4 h-4" /> Novo grupo
        </button>
        <button type="button" onClick={() => setServerDialog({})} className="px-3 py-2 bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer">
          <Plus className="w-4 h-4" /> Novo servidor
        </button>
      </div>

      {!data.loading && data.servers.length === 0 && data.groups.length === 0 && (
        <p className="text-sm text-muted-foreground border border-dashed border-border rounded-xl p-6 text-center">
          Nenhum servidor ainda. Crie um grupo (por exemplo, Homologação) e cadastre os servidores com o login para abrir com um clique.
        </p>
      )}
      {query.trim() && visible.length === 0 && <p className="text-xs text-muted-foreground">Nenhum servidor para "{query}".</p>}

      {visible.map(({ group, servers }) => (
        <section key={group?.id ?? 'sem-grupo'} className="cockpit-panel rounded-xl border border-border overflow-hidden">
          <header className="px-3 py-2 flex items-center gap-2 border-b border-border/60 bg-muted/30">
            <h3 className="text-xs font-bold text-foreground mr-auto">
              {group?.name ?? 'Sem grupo'} <span className="text-muted-foreground font-normal">({servers.length})</span>
            </h3>
            {group && (
              <>
                <button type="button" onClick={() => setServerDialog({ groupId: group.id })} className="text-2xs font-bold text-primary hover:underline cursor-pointer">
                  + Servidor
                </button>
                <button type="button" onClick={() => setGroupDialog({ group })} aria-label={`Renomear ${group.name}`} title="Renomear grupo" className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer">
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button type="button" onClick={() => void confirmDeleteGroup(group)} aria-label={`Apagar ${group.name}`} title="Apagar grupo" className="p-1 rounded-lg text-muted-foreground hover:text-danger hover:bg-muted cursor-pointer">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </header>
          {servers.length === 0 ? (
            <p className="px-3 py-3 text-2xs text-muted-foreground">Grupo vazio.</p>
          ) : (
            <ul className="divide-y divide-border/60">
              {servers.map((server) => (
                <TerminalServerRow
                  key={server.id}
                  server={server}
                  isConnecting={data.connectingId === server.id}
                  onConnect={(s) => void data.connect(s)}
                  onEdit={(s) => setServerDialog({ server: s })}
                  onDelete={(s) => void confirmDeleteServer(s)}
                />
              ))}
            </ul>
          )}
        </section>
      ))}

      {serverDialog && (
        <TerminalServerModal
          open
          server={serverDialog.server}
          defaultGroupId={serverDialog.groupId}
          groups={data.groups}
          onClose={() => setServerDialog(null)}
          onSave={data.saveServer}
        />
      )}
      {groupDialog && <TerminalGroupModal open group={groupDialog.group} onClose={() => setGroupDialog(null)} onSave={data.saveGroup} />}
    </div>
  );
};
