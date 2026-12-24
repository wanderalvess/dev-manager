import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { TerminalServer, TerminalServerGroup } from '../../../shared/types';
import { groupServers, searchServers } from '../../../shared/terminalServers';
import { usePageRefresh } from '../hooks/app/usePageRefresh';
import { useTerminalServers } from '../hooks/terminalServers/useTerminalServers';
import { useRdpSessions } from '../hooks/terminalServers/useRdpSessions';
import { useRdpStageLayout } from '../hooks/terminalServers/useRdpStageLayout';
import { useRdpRecording } from '../hooks/terminalServers/useRdpRecording';
import { requestConfirm } from '../components/ui/confirmService';
import { PageHeader } from '../components/ui/PageHeader';
import { TerminalServerSidebar } from '../components/terminalServers/TerminalServerSidebar';
import { TerminalServerModal } from '../components/terminalServers/TerminalServerModal';
import { TerminalGroupModal } from '../components/terminalServers/TerminalGroupModal';
import { RdpTabBar } from '../components/terminalServers/RdpTabBar';
import { RdpStagePlaceholder } from '../components/terminalServers/RdpStagePlaceholder';
import { RdpRecordButtons, RdpRecordingStrip } from '../components/terminalServers/RdpRecording';
import { QuickConnectModal } from '../components/terminalServers/QuickConnectModal';
import { SaveQuickSessionButton } from '../components/terminalServers/SaveQuickSessionButton';
import { showToast } from '../components/ToastHost';

type ServerDialog = { server?: TerminalServer; groupId?: string; initial?: Partial<TerminalServer> } | null;
type GroupDialog = { group?: TerminalServerGroup } | null;

/**
 * Servidores (RDP): lista de conexões em grupos à esquerda e, à direita, as sessões abertas em abas dentro do Hub.
 * A imagem da sessão é uma janela do Windows posicionada sobre a área da aba (ver `useRdpStageLayout`); sem suporte a
 * isso (navegador, fora do Windows), o clique abre o servidor no Área de Trabalho Remota do Windows.
 */
export const TerminalServersPage: React.FC<{ isActive?: boolean }> = ({ isActive = true }) => {
  const data = useTerminalServers();
  usePageRefresh('terminal-servers', data.reload);
  const rdp = useRdpSessions();
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [serverDialog, setServerDialog] = useState<ServerDialog>(null);
  const [groupDialog, setGroupDialog] = useState<GroupDialog>(null);
  const [recordingOptions, setRecordingOptions] = useState(false);
  const [quickConnect, setQuickConnect] = useState(false);
  const desktop = !(window as unknown as { __HUB_WEB_BRIDGE__?: boolean }).__HUB_WEB_BRIDGE__;
  const stageRef = useRef<HTMLDivElement>(null);

  const rec = useRdpRecording(rdp.active?.name);
  const { measure } = useRdpStageLayout({ stageRef, enabled: isActive && rdp.supported === true, sessionId: rdp.activeId });
  const views = useMemo(() => groupServers(searchServers(data.servers, query), data.groups), [data.servers, data.groups, query]);
  // Com busca ativa, só os grupos que tiveram resposta; sem busca, mostra também os grupos vazios para receber servidores
  const visible = query.trim() ? views.filter((v) => v.servers.length > 0) : views;

  // Tela cheia = a janela do Hub inteira; sai sozinha ao trocar de tela ou ao fechar a última aba
  useEffect(() => {
    if (!isActive || rdp.tabs.length === 0) setFullscreen(false);
  }, [isActive, rdp.tabs.length]);
  useEffect(() => {
    if (!fullscreen) return undefined;
    void window.electronAPI.rdpSetFullScreen(true);
    return () => void window.electronAPI.rdpSetFullScreen(false);
  }, [fullscreen]);

  // Trocar de aba leva o destaque da lista junto; clicar num servidor sem sessão destaca só ele
  useEffect(() => {
    if (rdp.activeId) setSelectedId(rdp.activeId);
  }, [rdp.activeId]);

  const connect = (server: TerminalServer) => {
    setSelectedId(server.id);
    if (rdp.supported) void rdp.open(server, measure());
    else void data.connect(server);
  };
  const select = (server: TerminalServer) => {
    setSelectedId(server.id);
    if (rdp.sessions[server.id]) rdp.setActiveId(server.id);
  };
  const openExternal = (id: string) => {
    const server = data.servers.find((s) => s.id === id);
    if (server) void data.connect(server);
    else showToast('Este servidor não está mais na lista. Cadastre de novo para abrir no Windows.', 'error');
  };

  const importFile = async () => {
    const initial = await data.importFile();
    if (initial) setServerDialog({ initial });
  };
  const saveQuickSession = async (id: string) => {
    const res = await window.electronAPI.rdpSaveQuickSession(id);
    if (data.applyResult(res)) showToast(`Conexão salva na lista como "${res.server?.name ?? ''}". Edite para mudar o nome e o grupo.`, 'success');
  };

  const confirmDeleteServer = async (server: TerminalServer) => {
    const ok = await requestConfirm({ title: 'Apagar servidor', message: `Apagar "${server.name}" da lista? A senha salva dele também é apagada${rdp.sessions[server.id] ? ' e a sessão aberta é fechada' : ''}.`, tone: 'danger', confirmLabel: 'Apagar' });
    if (!ok) return;
    if (rdp.sessions[server.id]) await rdp.close(server.id);
    await data.deleteServer(server.id);
  };

  const confirmDeleteGroup = async (group: TerminalServerGroup) => {
    const ok = await requestConfirm({ title: 'Apagar grupo', message: `Apagar o grupo "${group.name}"? Os servidores dele não são apagados: passam para "Sem grupo".`, tone: 'danger', confirmLabel: 'Apagar grupo' });
    if (ok) await data.deleteGroup(group.id);
  };

  return (
    <div className="h-full w-full flex flex-col gap-3 px-4 py-3 md:px-5 md:py-4">
      <PageHeader page="terminal-servers" description={data.servers.length > 0 ? `${data.servers.length} ${data.servers.length === 1 ? 'conexão' : 'conexões'}` : undefined} />
      <div className="flex-1 min-h-0 min-w-0 flex rounded-xl border border-border overflow-hidden">
      {!fullscreen && (
        <TerminalServerSidebar
          views={visible}
          hasAny={data.servers.length > 0 || data.groups.length > 0}
          query={query}
          onQuery={setQuery}
          statusOf={(id) => rdp.sessions[id]?.status}
          loading={data.loading}
          loadError={data.loadError}
          onRetryLoad={() => void data.reload()}
          selectedId={selectedId}
          launchingId={data.connectingId}
          onSelect={select}
          onConnect={connect}
          onEdit={(server) => setServerDialog({ server })}
          onDelete={(server) => void confirmDeleteServer(server)}
          onNewServer={(groupId) => setServerDialog({ groupId })}
          onNewGroup={() => setGroupDialog({})}
          onQuickConnect={rdp.supported ? () => setQuickConnect(true) : undefined}
          onImport={desktop ? () => void importFile() : undefined}
          onEditGroup={(group) => setGroupDialog({ group })}
          onDeleteGroup={(group) => void confirmDeleteGroup(group)}
        />
      )}

      <section className={fullscreen ? 'fixed top-0 right-0 bottom-0 left-0 z-40 flex flex-col bg-background' : 'flex-1 min-w-0 flex flex-col bg-background'} aria-label="Sessões">
        {(rdp.tabs.length > 0 || rec.recording) && (
          <RdpTabBar
            tabs={rdp.tabs}
            activeId={rdp.activeId}
            fullscreen={fullscreen}
            onSelect={(id) => {
              rdp.setActiveId(id);
              setSelectedId(id);
            }}
            onClose={(id) => void rdp.close(id)}
            onReconnect={(id) => void rdp.reconnect(id)}
            onDisconnect={(id) => void rdp.disconnect(id)}
            onToggleFullscreen={() => setFullscreen((on) => !on)}
            extraActions={
              <>
                {rdp.active?.quick && <SaveQuickSessionButton onSave={() => void saveQuickSession(rdp.active!.id)} />}
                <RdpRecordButtons
                rec={rec}
                canStart={Boolean(rdp.active)}
                optionsOpen={recordingOptions}
                onToggleOptions={() => {
                  if (!recordingOptions) void rec.refreshOptions();
                  setRecordingOptions((open) => !open);
                }}
                />
              </>
            }
          />
        )}
        <RdpRecordingStrip rec={rec} optionsOpen={recordingOptions} />
        {/* Área medida: a janela da sessão é posicionada exatamente sobre ela */}
        <div ref={stageRef} className="flex-1 min-h-0 relative bg-muted/30">
          <RdpStagePlaceholder
            session={rdp.active}
            supported={rdp.supported}
            noServers={!data.loading && !data.loadError && data.servers.length === 0}
            onNewServer={() => setServerDialog({})}
            onReconnect={(id) => void rdp.reconnect(id)}
            onClose={(id) => void rdp.close(id)}
            onOpenExternal={openExternal}
            onSaveQuick={(id) => void saveQuickSession(id)}
          />
        </div>
      </section>
      </div>

      {serverDialog && (
        <TerminalServerModal
          open
          server={serverDialog.server}
          initial={serverDialog.initial}
          onExport={desktop ? (server) => void data.exportFile(server) : undefined}
          defaultGroupId={serverDialog.groupId}
          groups={data.groups}
          onClose={() => setServerDialog(null)}
          onSave={data.saveServer}
        />
      )}
      {quickConnect && <QuickConnectModal onClose={() => setQuickConnect(false)} onConnect={(input) => rdp.openQuick(input, measure())} />}
      {groupDialog && <TerminalGroupModal open group={groupDialog.group} onClose={() => setGroupDialog(null)} onSave={data.saveGroup} />}
    </div>
  );
};
