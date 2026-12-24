import React, { useEffect, useState } from 'react';
import { FolderOpen, Plus } from 'lucide-react';
import { MCP_SECRET_PLACEHOLDER, type McpImportCandidate, type McpServerConfig, type McpServerView } from '../../../../../shared/mcpHub';
import { getAppPage } from '../../../utils/appPages';
import { requestConfirm } from '../../ui/confirmService';
import { AppliesNowTag } from '../AppliesNowTag';
import { SettingsCard, SettingsEmpty, SETTINGS_BUTTON_CLASS, SETTINGS_GHOST_BUTTON_CLASS, SETTINGS_PRIMARY_BUTTON_CLASS } from '../SettingsCard';
import { SettingsRemoveButton } from '../SettingsControls';
import { McpServerForm, type McpServerDraft } from './McpServerForm';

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

const emptyDraft: McpServerDraft = { id: '', name: '', transport: 'http', url: '', headers: '', command: '', args: '', env: '' };

const ROW = 'flex flex-wrap items-center gap-2 py-2';

/** Servidores MCP usados pela tela Jira & Zephyr. Importa o mcp.json que já existe; cadastro à mão só se não houver nenhum. */
export const McpServersCard: React.FC = () => {
  const [servers, setServers] = useState<McpServerView[]>([]);
  const [candidates, setCandidates] = useState<McpImportCandidate[]>([]);
  const [draft, setDraft] = useState<McpServerDraft | null>(null);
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
      // null: a escolha do arquivo foi cancelada, nada mudou
      if ((await fn()) === null) return;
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
      const count = res.tools.length;
      setMessage({ ok: true, text: `${s.name}: conectado, ${count} ${count === 1 ? 'ferramenta' : 'ferramentas'}.` });
    } catch (e) {
      setMessage({ ok: false, text: `${s.name}: ${errorText(e)}` });
    } finally {
      setTesting('');
    }
  };

  return (
    <SettingsCard
      id="field-tokens-mcp"
      title="Servidores MCP (Jira & Zephyr)"
      description={`A tela ${getAppPage('qa-jira-zephyr').label} usa os mesmos servidores que o VS Code. Se a máquina já tem um mcp.json, importe-o em vez de cadastrar de novo.`}
      actions={
        <>
          <AppliesNowTag />
          <button type="button" className={SETTINGS_BUTTON_CLASS} onClick={() => void pick()}>
            <FolderOpen className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" /> Procurar mcp.json
          </button>
          <button type="button" className={SETTINGS_BUTTON_CLASS} onClick={() => setDraft({ ...emptyDraft })}>
            <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Cadastrar à mão
          </button>
        </>
      }
    >
      {servers.length > 0 && (
        <ul className="divide-y divide-border border-t border-border">
          {servers.map((s) => (
            <li key={s.id} className={ROW}>
              <div className="min-w-0 flex-1 basis-48">
                <p className="text-[13px] font-semibold text-foreground">
                  {s.name}
                  <span className="ml-2 text-xs font-normal text-muted-foreground">
                    {s.transport}, {s.origin ? 'importado' : 'cadastrado à mão'}
                  </span>
                </p>
                <p className="truncate font-mono text-xs text-muted-foreground" title={s.url || s.command}>
                  {s.url || s.command}
                </p>
              </div>
              <button type="button" className={SETTINGS_BUTTON_CLASS} disabled={testing === s.id} onClick={() => void test(s)}>
                {testing === s.id ? 'Testando…' : 'Testar conexão'}
              </button>
              <button type="button" className={SETTINGS_GHOST_BUTTON_CLASS} aria-label={`Editar ${s.name}`} onClick={() => edit(s)}>
                Editar
              </button>
              <SettingsRemoveButton label={`Remover ${s.name}`} onClick={() => void remove(s)} />
            </li>
          ))}
        </ul>
      )}

      {candidates.length > 0 && (
        <div className="border-t border-border pt-4">
          <p className="text-xs font-medium text-muted-foreground">Arquivos encontrados nesta máquina</p>
          <ul className="divide-y divide-border">
            {candidates.map((c) => (
              <li key={c.path} className={ROW}>
                <div className="min-w-0 flex-1 basis-48">
                  <p className="text-[13px] font-semibold text-foreground">
                    {c.label}
                    <span className="ml-2 text-xs font-normal text-muted-foreground">{c.servers === 1 ? '1 servidor' : `${c.servers} servidores`}</span>
                  </p>
                  <p className="truncate font-mono text-xs text-muted-foreground" title={c.path}>
                    {c.path}
                  </p>
                </div>
                <button
                  type="button"
                  className={servers.length === 0 ? SETTINGS_PRIMARY_BUTTON_CLASS : SETTINGS_BUTTON_CLASS}
                  aria-label={`Importar ${c.label}`}
                  onClick={() => void importFrom(c.path)}
                >
                  Importar
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {detectError && <p className="text-xs text-danger">Não foi possível procurar o mcp.json: {detectError}</p>}

      {!detectError && candidates.length === 0 && servers.length === 0 && !draft && (
        <SettingsEmpty>Nenhum mcp.json encontrado nesta máquina. Procure o arquivo ou cadastre um servidor à mão.</SettingsEmpty>
      )}

      {draft && <McpServerForm draft={draft} onChange={setDraft} onCancel={() => setDraft(null)} onSave={save} />}

      {message && (
        <p role={message.ok ? 'status' : 'alert'} className={`text-xs ${message.ok ? 'text-success' : 'text-danger'}`}>
          {message.text}
        </p>
      )}
    </SettingsCard>
  );
};
