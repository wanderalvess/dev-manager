import React, { useEffect, useState } from 'react';
import { FileJson, Plus, Trash2, Wrench } from 'lucide-react';
import {
  MCP_SECRET_PLACEHOLDER,
  type McpImportCandidate,
  type McpServerConfig,
  type McpServerView,
  type McpTransportKind
} from '../../../../../shared/mcpHub';
import { getAppPage } from '../../../utils/appPages';
import { requestConfirm } from '../../ui/confirmService';
import { AppliesNowTag } from '../AppliesNowTag';
import { SettingsCard, SETTINGS_BUTTON_CLASS, SETTINGS_GHOST_BUTTON_CLASS, SETTINGS_INPUT_CLASS, SETTINGS_PRIMARY_BUTTON_CLASS } from '../SettingsCard';

/** "Nome: valor" por linha → objeto. Linha com o marcador mantém o segredo já salvo. */
const parseKv = (text: string): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const line of text.split('\n')) {
    const i = line.indexOf(':');
    if (i > 0) out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return out;
};

const errorText = (e: unknown): string => (e instanceof Error ? e.message : String(e));

interface Draft {
  id: string;
  name: string;
  transport: McpTransportKind;
  url: string;
  headers: string;
  command: string;
  args: string;
  env: string;
}

const emptyDraft: Draft = { id: '', name: '', transport: 'http', url: '', headers: '', command: '', args: '', env: '' };

/** Servidores MCP usados pela tela Jira & Zephyr. Importa o mcp.json que já existe; cadastro à mão só se não houver nenhum. */
export const McpServersCard: React.FC = () => {
  const [servers, setServers] = useState<McpServerView[]>([]);
  const [candidates, setCandidates] = useState<McpImportCandidate[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [testing, setTesting] = useState('');
  const [detectError, setDetectError] = useState<string | null>(null);

  const reload = async () => {
    setServers(await window.electronAPI.qaMcpList());
    try {
      setCandidates(await window.electronAPI.qaMcpDetect());
      setDetectError(null);
    } catch (e) {
      setDetectError(errorText(e));
    }
  };
  useEffect(() => {
    void reload().catch((e) => setMessage({ ok: false, text: `Não foi possível ler os servidores: ${errorText(e)}` }));
  }, []);

  const run = async (fn: () => Promise<unknown>, done: string) => {
    setMessage(null);
    try {
      await fn();
      setMessage({ ok: true, text: done });
      await reload();
    } catch (e) {
      setMessage({ ok: false, text: errorText(e) });
    }
  };

  const remove = async (s: McpServerView) => {
    const confirmed = await requestConfirm({
      title: `Remover o servidor "${s.name}"?`,
      message: `A chave salva dele vai junto e ${getAppPage('qa-jira-zephyr').label} deixa de usá-lo na hora.`,
      confirmLabel: 'Remover',
      tone: 'danger'
    });
    if (confirmed) await run(() => window.electronAPI.qaMcpRemove(s.id), 'Servidor removido.');
  };

  const importFrom = (file: string) => run(() => window.electronAPI.qaMcpImport(file), 'Servidores importados. A chave continua criptografada no Hub.');

  const pick = () => run(() => window.electronAPI.qaMcpPickAndImport(), 'Servidores importados do arquivo escolhido.');

  const save = () => {
    if (!draft) return;
    const config: McpServerConfig = {
      id: draft.id,
      name: draft.name,
      transport: draft.transport,
      url: draft.url,
      headers: draft.transport === 'stdio' ? undefined : parseKv(draft.headers),
      command: draft.command,
      args: draft.args.split(/\s+/).filter(Boolean),
      env: draft.transport === 'stdio' ? parseKv(draft.env) : undefined,
      enabled: true
    };
    void run(async () => {
      await window.electronAPI.qaMcpSave(config);
      setDraft(null);
    }, 'Servidor salvo.');
  };

  const edit = (s: McpServerView) =>
    setDraft({
      id: s.id,
      name: s.name,
      transport: s.transport,
      url: s.url ?? '',
      headers: s.headerNames.map((n) => `${n}: ${MCP_SECRET_PLACEHOLDER}`).join('\n'),
      command: s.command ?? '',
      args: (s.args ?? []).join(' '),
      env: s.envNames.map((n) => `${n}: ${MCP_SECRET_PLACEHOLDER}`).join('\n')
    });

  const test = async (s: McpServerView) => {
    setTesting(s.id);
    setMessage(null);
    try {
      const res = await window.electronAPI.qaMcpTools(s.id);
      if (!res.success) throw new Error(res.error || 'o servidor não listou as ferramentas');
      setMessage({ ok: true, text: `${s.name}: conectado, ${res.tools.length} ferramenta(s).` });
    } catch (e) {
      setMessage({ ok: false, text: `${s.name}: ${errorText(e)}` });
    } finally {
      setTesting('');
    }
  };

  const noServers = servers.length === 0;

  return (
    <SettingsCard
      id="field-tokens-mcp"
      title="Servidores MCP (Jira & Zephyr)"
      description="A tela Jira & Zephyr usa os mesmos servidores que o VS Code. Se você já tem um mcp.json, importe-o: não precisa cadastrar de novo. Só cadastre à mão se a máquina não tiver nenhum."
      actions={
        <>
          <AppliesNowTag />
          <button type="button" className={SETTINGS_BUTTON_CLASS} onClick={() => setDraft({ ...emptyDraft })}>
            <Plus className="w-3.5 h-3.5" /> Cadastrar à mão
          </button>
        </>
      }
    >
      {candidates.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Encontrei estes arquivos nesta máquina:</p>
          {candidates.map((c) => (
            <div key={c.path} className="flex items-center gap-3 rounded-lg border border-border px-3 py-2">
              <FileJson className="w-4 h-4 text-muted-foreground" />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-foreground">{c.label}</div>
                <div className="text-xs text-muted-foreground font-mono truncate">{c.path} · {c.servers} servidor(es)</div>
              </div>
              <button type="button" className={SETTINGS_PRIMARY_BUTTON_CLASS} onClick={() => void importFrom(c.path)}>
                Importar
              </button>
            </div>
          ))}
        </div>
      )}

      {detectError && <p className="text-xs text-danger">Não foi possível procurar o mcp.json: {detectError}</p>}

      {!detectError && candidates.length === 0 && noServers && (
        <p className="text-sm text-muted-foreground">Não encontrei nenhum mcp.json nesta máquina. Escolha o arquivo ou cadastre um servidor à mão.</p>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="button" className={SETTINGS_BUTTON_CLASS} onClick={() => void pick()}>
          <FileJson className="w-3.5 h-3.5" /> Escolher outro arquivo…
        </button>
      </div>

      {servers.length > 0 && (
        <ul className="space-y-2">
          {servers.map((s) => (
            <li key={s.id} className="flex items-center gap-2 text-sm">
              <span className="font-medium text-foreground w-36 truncate">{s.name}</span>
              <span className="text-xs text-muted-foreground w-12">{s.transport}</span>
              <span className="text-xs text-muted-foreground flex-1 truncate">{s.url || s.command}</span>
              <span className="text-xs text-muted-foreground">{s.origin ? 'importado' : 'manual'}</span>
              <button type="button" className={SETTINGS_BUTTON_CLASS} disabled={testing === s.id} onClick={() => void test(s)}>
                <Wrench className="w-3.5 h-3.5" /> {testing === s.id ? 'Testando…' : 'Testar'}
              </button>
              <button type="button" className={SETTINGS_GHOST_BUTTON_CLASS} onClick={() => edit(s)}>Editar</button>
              <button
                type="button"
                aria-label={`Remover ${s.name}`}
                title={`Remover ${s.name}`}
                className={`${SETTINGS_GHOST_BUTTON_CLASS} hover:text-danger`}
                onClick={() => void remove(s)}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {draft && (
        <div className="border-t border-border pt-4 grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-xs font-medium text-muted-foreground">Nome</span>
            <input className={SETTINGS_INPUT_CLASS} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="jira" />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-muted-foreground">Tipo</span>
            <select className={SETTINGS_INPUT_CLASS} value={draft.transport} onChange={(e) => setDraft({ ...draft, transport: e.target.value as McpTransportKind })}>
              <option value="http">HTTP (URL)</option>
              <option value="sse">SSE (URL)</option>
              <option value="stdio">stdio (comando local)</option>
            </select>
          </label>
          {draft.transport === 'stdio' ? (
            <>
              <label className="space-y-1">
                <span className="text-xs font-medium text-muted-foreground">Comando</span>
                <input className={SETTINGS_INPUT_CLASS} value={draft.command} onChange={(e) => setDraft({ ...draft, command: e.target.value })} placeholder="npx" />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-muted-foreground">Argumentos (separados por espaço)</span>
                <input className={SETTINGS_INPUT_CLASS} value={draft.args} onChange={(e) => setDraft({ ...draft, args: e.target.value })} />
              </label>
              <label className="space-y-1 col-span-2">
                <span className="text-xs font-medium text-muted-foreground">Variáveis de ambiente (uma por linha, NOME: valor)</span>
                <textarea className={`${SETTINGS_INPUT_CLASS} h-auto py-2`} rows={3} value={draft.env} onChange={(e) => setDraft({ ...draft, env: e.target.value })} />
              </label>
            </>
          ) : (
            <>
              <label className="space-y-1 col-span-2">
                <span className="text-xs font-medium text-muted-foreground">URL</span>
                <input className={SETTINGS_INPUT_CLASS} value={draft.url} onChange={(e) => setDraft({ ...draft, url: e.target.value })} placeholder="https://mcp-jira.exemplo.com/mcp" />
              </label>
              <label className="space-y-1 col-span-2">
                <span className="text-xs font-medium text-muted-foreground">Cabeçalhos (uma linha por cabeçalho, ex.: Authorization: Bearer …)</span>
                <textarea className={`${SETTINGS_INPUT_CLASS} h-auto py-2`} rows={2} value={draft.headers} onChange={(e) => setDraft({ ...draft, headers: e.target.value })} />
              </label>
            </>
          )}
          <div className="col-span-2 flex justify-end gap-2">
            <button type="button" className={SETTINGS_BUTTON_CLASS} onClick={() => setDraft(null)}>Cancelar</button>
            <button type="button" className={SETTINGS_PRIMARY_BUTTON_CLASS} onClick={save}>Salvar</button>
          </div>
        </div>
      )}

      {message && (
        <p role={message.ok ? 'status' : 'alert'} className={`text-sm ${message.ok ? 'text-success' : 'text-danger'}`}>
          {message.text}
        </p>
      )}
    </SettingsCard>
  );
};
