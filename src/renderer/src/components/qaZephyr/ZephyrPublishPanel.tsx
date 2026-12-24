import React from 'react';
import { FolderOpen, Plug, Plus, Send, Settings, Sparkles } from 'lucide-react';
import { COPILOT_CLI_USAGE_WARNING } from '../../../../shared/types';
import { useZephyrPublish } from '../../hooks/qaZephyr/useZephyrPublish';
import { settingsPath } from '../../utils/settingsPath';
import { isWebBridge } from '../../utils/webBridgeMode';
import { showToast } from '../ToastHost';
import { EmptyState, LoadState, UI_PRIMARY_BUTTON_CLASS } from '../ui/LoadState';
import { BTN_PRIMARY, BTN_SECONDARY, CARD, INPUT, LABEL, TEXTAREA, errorText } from './styles';
import { ZephyrCaseEditor } from './ZephyrCaseEditor';
import { ZephyrFields } from './ZephyrFields';
import { ZephyrHowTo } from './ZephyrHowTo';

const MAX_FOLDER_HINTS = 50;

const Problems: React.FC<{ items: string[] }> = ({ items }) =>
  items.length === 0 ? null : (
    <p className="text-xs text-muted-foreground">Falta: {items.slice(0, 4).join(' ')}{items.length > 4 ? ` (+${items.length - 4})` : ''}</p>
  );

/** Casos e ciclos publicados pelas tools do MCP do Zephyr. A IA é opcional e só preenche o rascunho. */
export const ZephyrPublishPanel: React.FC<{ isActive: boolean; onOpenHelp?: () => void; onOpenTokenSettings?: () => void }> = ({ isActive, onOpenHelp, onOpenTokenSettings }) => {
  const z = useZephyrPublish(isActive);
  const locked = z.busy !== '';
  const pickWorkspace = async () => {
    try {
      const dir = await window.electronAPI.selectDirectory(z.workspace || undefined);
      if (dir) z.setWorkspace(dir);
    } catch (err) {
      showToast(`Não foi possível escolher a pasta: ${errorText(err)}`, 'error');
    }
  };

  if (z.servers === null) {
    return (
      <LoadState
        loading={!z.serversError}
        loadingLabel="Verificando os servidores MCP…"
        error={z.serversError}
        errorTitle="Não foi possível ler os servidores MCP"
        onRetry={() => void z.loadServers()}
        isEmpty={false}
        empty={null}
      >
        {null}
      </LoadState>
    );
  }
  if (z.usable.length === 0) {
    const failed = z.servers.filter((s) => s.error);
    const web = isWebBridge();
    return (
      <div className="lg:h-full flex flex-col gap-4">
        <EmptyState
          className="flex-1"
          icon={Plug}
          title={
            web
              ? 'Publicar no Zephyr funciona só no aplicativo instalado'
              : z.servers.length === 0
                ? 'Nenhum servidor MCP cadastrado'
                : 'Nenhum servidor MCP cria casos e ciclos no Zephyr'
          }
          description={
            web ? (
              'Os servidores MCP rodam na sua máquina, e o Hub aberto no navegador não tem acesso a eles.'
            ) : (
              <>
                Importe o mcp.json em {settingsPath('tokens')}.
                {failed.map((s) => (
                  <span key={s.id} className="block mt-1 text-danger break-words">
                    {s.name}: {s.error}
                  </span>
                ))}
              </>
            )
          }
          action={
            !web &&
            onOpenTokenSettings && (
              <button type="button" className={UI_PRIMARY_BUTTON_CLASS} onClick={onOpenTokenSettings}>
                <Settings className="w-3.5 h-3.5" aria-hidden /> Abrir Integrações & Tokens
              </button>
            )
          }
        />
        <ZephyrHowTo onOpenHelp={onOpenHelp} />
      </div>
    );
  }

  const term = z.folder.trim().toLowerCase();
  const folderHints = (z.project?.folders ?? []).filter((f) => f.toLowerCase().includes(term)).slice(0, MAX_FOLDER_HINTS);

  return (
    <div className="flex flex-col gap-4 lg:h-full lg:min-h-0">
      <div className={`${CARD} shrink-0`}>
        <div className="flex flex-wrap items-end gap-3">
          <label className="block space-y-1 flex-1 min-w-64">
            <span className={LABEL}>Issue (URL ou chave)</span>
            <input className={INPUT} placeholder="PROJ-1234" value={z.issue} disabled={locked} onChange={(e) => z.setIssue(e.target.value)} />
          </label>
          <label className="block space-y-1 w-52">
            <span className={LABEL}>Servidor MCP</span>
            <select className={INPUT} value={z.serverId} disabled={locked} onChange={(e) => z.setServerId(e.target.value)}>
              {z.usable.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <button type="button" className={z.project ? BTN_SECONDARY : BTN_PRIMARY} disabled={locked || !z.projectKey} onClick={() => void z.loadProject()}>
            {z.busy === 'project' ? 'Carregando…' : z.project ? `Recarregar ${z.projectKey}` : z.projectKey ? `Carregar projeto ${z.projectKey}` : 'Carregar projeto'}
          </button>
          <button type="button" className={BTN_SECONDARY} disabled={locked || !z.issueKey} title={COPILOT_CLI_USAGE_WARNING} onClick={() => void z.suggest()}>
            <Sparkles className="w-3.5 h-3.5" /> {z.busy === 'suggest' ? 'Lendo a issue e sugerindo…' : 'Sugerir casos com IA'}
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 text-xs text-muted-foreground">
          <div className="flex items-center gap-2 min-w-0">
            <span className="truncate" title={z.workspace}>Pasta do projeto (.zephyr): {z.workspace || 'a do Hub'}</span>
            <button type="button" className="shrink-0 font-medium hover:text-foreground flex items-center gap-1 cursor-pointer" disabled={locked} onClick={() => void pickWorkspace()}>
              <FolderOpen className="w-3.5 h-3.5" /> Escolher…
            </button>
            {z.workspace && <button type="button" className="shrink-0 font-medium hover:text-foreground cursor-pointer" disabled={locked} onClick={() => z.setWorkspace('')}>Usar a do Hub</button>}
          </div>
          <span>IA opcional: envia o texto da issue ao Copilot CLI e gasta créditos da sua conta.</span>
        </div>
      </div>

      {z.message && (
        <p role={z.message.ok ? 'status' : 'alert'} className={`shrink-0 max-h-40 overflow-y-auto whitespace-pre-wrap break-words rounded-[10px] border p-3 text-sm ${z.message.ok ? 'border-border bg-muted/40 text-foreground' : 'border-danger/40 bg-danger/10 text-danger'}`}>{z.message.text}</p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_26rem] gap-4 lg:flex-1 lg:min-h-0">
        <section aria-label="Casos" className="space-y-4 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
          {z.cases.map((c, i) => (
            <ZephyrCaseEditor key={c.id} index={i} draft={c} error={z.failures[c.id]} disabled={locked} onChange={z.updateCase} onRemove={() => void z.removeCase(c.id)} />
          ))}
          <button type="button" className={BTN_SECONDARY} disabled={locked} onClick={z.addCase}><Plus className="w-3.5 h-3.5" /> Adicionar caso</button>
        </section>

        <aside aria-label="Publicação" className="space-y-4 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
          <ZephyrHowTo key={z.project ? 'ready' : 'start'} open={!z.project} onOpenHelp={onOpenHelp} />
          {!z.project ? (
            <p className="text-sm text-muted-foreground">Carregue o projeto para preencher a pasta e os campos obrigatórios e publicar.</p>
          ) : (
            <>
              <fieldset disabled={locked} className={CARD}>
                <div className="text-sm font-semibold text-foreground">Publicar os casos</div>
                <p className="text-xs text-muted-foreground">Vale para todos os casos da tela, que ficam vinculados à issue {z.issueKey}.</p>
                <div className="space-y-3">
                  <label className="block space-y-1">
                    <span className={LABEL}>Pasta (criada se não existir)</span>
                    <input className={INPUT} list="zephyr-folders" placeholder="/Vendas/Rotina 316" value={z.folder} onChange={(e) => z.setFolder(e.target.value)} />
                    <datalist id="zephyr-folders">{folderHints.map((f) => <option key={f} value={f} />)}</datalist>
                  </label>
                  <label className="block space-y-1">
                    <span className={LABEL}>Prioridade</span>
                    <select className={INPUT} value={z.priority} onChange={(e) => z.setPriority(e.target.value)}>
                      <option value="">Padrão do projeto</option>
                      {z.project.priorities.map((p) => <option key={p} value={p}>{p}</option>)}
                    </select>
                  </label>
                </div>
                <ZephyrFields fields={z.project.caseFields} values={z.caseFields} onChange={z.setCaseField} />
                <button type="button" className={BTN_PRIMARY} disabled={z.problems.length > 0} onClick={() => void z.publish()}>
                  <Send className="w-3.5 h-3.5" /> {z.busy === 'publish' ? 'Validando e aguardando sua autorização…' : `Publicar ${z.cases.length} caso(s)`}
                </button>
                <Problems items={z.problems} />
              </fieldset>

              <fieldset disabled={locked} className={CARD}>
                <div className="text-sm font-semibold text-foreground">Criar o ciclo</div>
                <div className="space-y-3">
                  <label className="block space-y-1">
                    <span className={LABEL}>Nome do ciclo</span>
                    <input className={INPUT} maxLength={255} value={z.cycleName} onChange={(e) => z.setCycleName(e.target.value)} />
                  </label>
                  <label className="block space-y-1">
                    <span className={LABEL}>Casos (os publicados entram sozinhos)</span>
                    <textarea className={TEXTAREA} rows={2} placeholder="PROJ-T10, PROJ-T11" value={z.cycleKeys} onChange={(e) => z.setCycleKeys(e.target.value)} />
                  </label>
                </div>
                <ZephyrFields fields={z.project.cycleFields} values={z.cycleFields} onChange={z.setCycleField} />
                <button type="button" className={BTN_PRIMARY} disabled={z.cycleIssues.length > 0} onClick={() => void z.createCycle()}>
                  <Send className="w-3.5 h-3.5" /> {z.busy === 'cycle' ? 'Aguardando sua autorização…' : 'Criar ciclo'}
                </button>
                <Problems items={z.cycleIssues} />
              </fieldset>
            </>
          )}
        </aside>
      </div>
    </div>
  );
};
