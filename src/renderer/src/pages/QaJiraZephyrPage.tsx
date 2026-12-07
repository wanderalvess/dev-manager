import React, { useEffect, useState } from 'react';
import { Plug, Plus, Send, Trash2, Wrench } from 'lucide-react';
import {
  MCP_SECRET_PLACEHOLDER,
  firstProp,
  pickToolByRole,
  schemaProperties,
  type McpElicitationRequest,
  type McpServerView,
  type McpToolInfo,
  type McpTransportKind
} from '../../../shared/mcpHub';
import { Modal } from '../components/ui/Modal';

const INPUT = 'h-10 px-3 border border-input rounded-[10px] bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring w-full';
const TEXTAREA = 'px-3 py-2 border border-input rounded-[10px] bg-card text-sm text-foreground font-mono placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring w-full';
const BTN = 'h-10 px-3 border border-border rounded-[10px] bg-card hover:bg-muted text-sm font-medium text-foreground flex items-center gap-1.5 cursor-pointer disabled:opacity-50';
const BTN_PRIMARY = 'h-10 px-4 rounded-[10px] bg-primary text-primary-foreground hover:bg-primary/90 text-sm font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50';
const CARD = 'border border-border rounded-[14px] bg-card p-4 shadow-xs space-y-3';
const LABEL = 'text-xs font-medium text-muted-foreground';

/** "Nome: valor" por linha → objeto. Linha com o marcador mantém o segredo salvo. */
const parseKv = (text: string): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const line of text.split('\n')) {
    const i = line.indexOf(':');
    if (i > 0) out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return out;
};

interface Draft {
  id?: string;
  name: string;
  transport: McpTransportKind;
  url: string;
  headers: string;
  command: string;
  args: string;
  env: string;
}

const emptyDraft: Draft = { name: '', transport: 'http', url: '', headers: '', command: '', args: '', env: '' };

const toDraft = (s: McpServerView): Draft => ({
  id: s.id,
  name: s.name,
  transport: s.transport,
  url: s.url ?? '',
  headers: s.headerNames.map((n) => `${n}: ${MCP_SECRET_PLACEHOLDER}`).join('\n'),
  command: s.command ?? '',
  args: (s.args ?? []).join(' '),
  env: s.envNames.map((n) => `${n}: ${MCP_SECRET_PLACEHOLDER}`).join('\n')
});

export const QaJiraZephyrPage: React.FC<{ isActive?: boolean }> = () => {
  const [servers, setServers] = useState<McpServerView[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');
  const [tools, setTools] = useState<McpToolInfo[]>([]);
  const [toolsError, setToolsError] = useState('');
  const [bug, setBug] = useState({ issue: '', summary: '', description: '' });
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState<McpElicitationRequest | null>(null);

  const reload = () => window.electronAPI.qaMcpList().then(setServers).catch((e) => setError(String(e)));
  useEffect(() => {
    void reload();
    return window.electronAPI.onQaMcpElicitation((req) => setAsking(req));
  }, []);

  const answer = (ok: boolean) => {
    if (asking) void window.electronAPI.qaMcpAnswerElicitation(asking.requestId, ok);
    setAsking(null);
  };

  const save = async () => {
    if (!draft) return;
    setError('');
    try {
      const list = await window.electronAPI.qaMcpSave({
        id: draft.id ?? '',
        name: draft.name,
        transport: draft.transport,
        url: draft.url,
        headers: draft.transport === 'stdio' ? undefined : parseKv(draft.headers),
        command: draft.command,
        args: draft.args.split(/\s+/).filter(Boolean),
        env: draft.transport === 'stdio' ? parseKv(draft.env) : undefined,
        enabled: true
      });
      setServers(list);
      setDraft(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const loadTools = async (id: string) => {
    setSelectedId(id);
    setTools([]);
    setToolsError('');
    const res = await window.electronAPI.qaMcpTools(id);
    if (res.success) setTools(res.tools);
    else setToolsError(res.error ?? 'Falha ao listar as tools.');
  };

  const jiraServer = servers.find((s) => s.id === selectedId);
  const createTool = pickToolByRole(tools, 'createIssue');
  const bugArgs = (): Record<string, unknown> | null => {
    if (!createTool) return null;
    const project = bug.issue.split('-')[0];
    const args: Record<string, unknown> = {};
    const summaryKey = firstProp(createTool, ['summary', 'title', 'name']);
    const descKey = firstProp(createTool, ['description', 'body']);
    const projKey = firstProp(createTool, ['projectKey', 'project']);
    const typeKey = firstProp(createTool, ['issueType', 'issuetype', 'type']);
    const parentKey = firstProp(createTool, ['parentKey', 'parent', 'epicKey']);
    if (summaryKey) args[summaryKey] = bug.summary;
    if (descKey) args[descKey] = bug.description;
    if (projKey && project) args[projKey] = project;
    if (typeKey) args[typeKey] = 'Bug';
    if (parentKey && bug.issue) args[parentKey] = bug.issue;
    return args;
  };

  const sendBug = async () => {
    const args = bugArgs();
    if (!args || !jiraServer || !createTool) return;
    if (!window.confirm(`Criar o bug no Jira com a tool "${createTool.name}"?\n\n${JSON.stringify(args, null, 2)}`)) return;
    setBusy(true);
    setResult('');
    const res = await window.electronAPI.qaMcpCall(jiraServer.id, createTool.name, args);
    setBusy(false);
    setResult(res.success ? res.text || 'Criado.' : `Falha: ${res.error ?? 'erro desconhecido'}`);
  };

  const fields = createTool ? schemaProperties(createTool) : {};

  return (
    <div className="p-6 space-y-5 max-w-5xl mx-auto">
      <div>
        <h1 className="text-xl font-semibold text-foreground flex items-center gap-2">
          <Plug className="w-5 h-5" /> Jira & Zephyr (MCP)
        </h1>
        <p className="text-sm text-muted-foreground">
          Servidores MCP cadastrados no Hub, os mesmos que o VS Code usa. Criar bugs e casos é sempre uma ação sua.
        </p>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <section className={CARD}>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">Servidores</h2>
          <button type="button" className={BTN} onClick={() => setDraft({ ...emptyDraft })}>
            <Plus className="w-3.5 h-3.5" /> Novo servidor
          </button>
        </div>
        <ul className="space-y-2">
          {servers.map((s) => (
            <li key={s.id} className="flex items-center gap-2 text-sm">
              <span className="font-medium text-foreground w-40 truncate">{s.name}</span>
              <span className="text-xs text-muted-foreground w-12">{s.transport}</span>
              <span className="text-xs text-muted-foreground flex-1 truncate">{s.url || s.command}</span>
              <button type="button" className={BTN} onClick={() => void loadTools(s.id)}>
                <Wrench className="w-3.5 h-3.5" /> Ver tools
              </button>
              <button type="button" className={BTN} onClick={() => setDraft(toDraft(s))}>Editar</button>
              <button type="button" className={BTN} onClick={() => void window.electronAPI.qaMcpRemove(s.id).then(setServers)}>
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
          {servers.length === 0 && <li className="text-sm text-muted-foreground">Nenhum servidor cadastrado.</li>}
        </ul>

        {draft && (
          <div className="border-t border-border pt-3 grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <div className={LABEL}>Nome</div>
              <input className={INPUT} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Jira" />
            </div>
            <div className="space-y-1">
              <div className={LABEL}>Tipo</div>
              <select className={INPUT} value={draft.transport} onChange={(e) => setDraft({ ...draft, transport: e.target.value as McpTransportKind })}>
                <option value="http">HTTP (URL)</option>
                <option value="sse">SSE (URL)</option>
                <option value="stdio">stdio (comando local)</option>
              </select>
            </div>
            {draft.transport === 'stdio' ? (
              <>
                <div className="space-y-1">
                  <div className={LABEL}>Comando</div>
                  <input className={INPUT} value={draft.command} onChange={(e) => setDraft({ ...draft, command: e.target.value })} placeholder="npx" />
                </div>
                <div className="space-y-1">
                  <div className={LABEL}>Argumentos (separados por espaço)</div>
                  <input className={INPUT} value={draft.args} onChange={(e) => setDraft({ ...draft, args: e.target.value })} />
                </div>
                <div className="space-y-1 col-span-2">
                  <div className={LABEL}>Variáveis de ambiente (uma por linha, NOME: valor)</div>
                  <textarea className={TEXTAREA} rows={3} value={draft.env} onChange={(e) => setDraft({ ...draft, env: e.target.value })} />
                </div>
              </>
            ) : (
              <>
                <div className="space-y-1 col-span-2">
                  <div className={LABEL}>URL</div>
                  <input className={INPUT} value={draft.url} onChange={(e) => setDraft({ ...draft, url: e.target.value })} placeholder="https://mcp-jira.exemplo.com/mcp" />
                </div>
                <div className="space-y-1 col-span-2">
                  <div className={LABEL}>Cabeçalhos (uma linha por cabeçalho, ex.: Authorization: Bearer …)</div>
                  <textarea className={TEXTAREA} rows={2} value={draft.headers} onChange={(e) => setDraft({ ...draft, headers: e.target.value })} />
                </div>
              </>
            )}
            <div className="col-span-2 flex justify-end gap-2">
              <button type="button" className={BTN} onClick={() => setDraft(null)}>Cancelar</button>
              <button type="button" className={BTN_PRIMARY} onClick={() => void save()}>Salvar</button>
            </div>
          </div>
        )}
      </section>

      {selectedId && (
        <section className={CARD}>
          <h2 className="text-sm font-semibold text-foreground">Tools de {jiraServer?.name}</h2>
          {toolsError && <p className="text-sm text-red-600">{toolsError}</p>}
          <p className="text-xs text-muted-foreground">{tools.length} tool(s)</p>
          <div className="flex flex-wrap gap-1.5">
            {tools.map((t) => (
              <span key={t.name} title={t.description} className="text-xs font-mono px-2 py-1 rounded border border-border bg-muted/40">{t.name}</span>
            ))}
          </div>
        </section>
      )}

      {createTool && (
        <section className={CARD}>
          <h2 className="text-sm font-semibold text-foreground">Criar bug</h2>
          <p className="text-xs text-muted-foreground">
            Tool usada: <span className="font-mono">{createTool.name}</span>. Campos que ela aceita: {Object.keys(fields).join(', ') || 'não informados'}.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <input className={INPUT} placeholder="Issue (ex.: DDWMISSI-5712)" value={bug.issue} onChange={(e) => setBug({ ...bug, issue: e.target.value.toUpperCase() })} />
            <input className={INPUT} placeholder="Resumo do bug" value={bug.summary} onChange={(e) => setBug({ ...bug, summary: e.target.value })} />
            <textarea className={`${TEXTAREA} col-span-2`} rows={4} placeholder="Descrição" value={bug.description} onChange={(e) => setBug({ ...bug, description: e.target.value })} />
          </div>
          <details className="text-xs text-muted-foreground">
            <summary className="cursor-pointer">Argumentos que serão enviados</summary>
            <pre className="mt-2 p-2 rounded border border-border bg-muted/40 overflow-auto">{JSON.stringify(bugArgs(), null, 2)}</pre>
          </details>
          <div className="flex items-center gap-3">
            <button type="button" className={BTN_PRIMARY} disabled={busy || !bug.summary.trim()} onClick={() => void sendBug()}>
              <Send className="w-3.5 h-3.5" /> {busy ? 'Criando…' : 'Criar no Jira'}
            </button>
            {result && <span className="text-sm text-foreground">{result}</span>}
          </div>
        </section>
      )}

      <Modal
        open={!!asking}
        onClose={() => answer(false)}
        size="md"
        title="Confirmação pedida pelo servidor MCP"
        description={asking ? `${asking.serverName} pede a sua autorização:` : undefined}
        footer={
          <>
            <button type="button" className={BTN} onClick={() => answer(false)}>Recusar</button>
            <button type="button" className={BTN_PRIMARY} onClick={() => answer(true)}>Sim, li e autorizo</button>
          </>
        }
      >
        <pre className="whitespace-pre-wrap text-sm text-foreground">{asking?.message}</pre>
      </Modal>
    </div>
  );
};
