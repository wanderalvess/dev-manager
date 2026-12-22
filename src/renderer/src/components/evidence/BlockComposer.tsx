import React, { useEffect, useState } from 'react';
import { Play, Plus } from 'lucide-react';
import {
  BLOCK_KIND_LABEL,
  EVIDENCE_HTTP_METHODS,
  PHASE_LABEL,
  parseCurlCommand,
  type EvidenceBlockKind,
  type EvidenceHttpMethod,
  type EvidencePhase
} from '../../../../shared/evidenceTypes';
import type { HttpEnvironment } from '../../../../shared/httpClientTypes';
import type { DatabaseConnectionConfig } from '../../../../shared/types';
import { ChecksField, ExpectedField } from './BlockChecks';
import { BTN, BTN_PRIMARY, FIELD, KIND_ICON, MONO, errorText, type ApiSuggestion, type BlockResult, type StepBlocksApi } from './stepBlocksShared';

/** Formulário para registrar uma prova nova: executa pelo app (API/SQL) ou cria em branco para colar do Postman/SQL externo. */
export const BlockComposer: React.FC<{ api: StepBlocksApi; onClose: (added?: boolean) => void; initialPhase: EvidencePhase; initialKind: EvidenceBlockKind; suggestion?: ApiSuggestion }> = ({
  api,
  onClose,
  initialPhase,
  initialKind,
  suggestion
}) => {
  const [kind, setKind] = useState<EvidenceBlockKind>(initialKind);
  const [phase, setPhase] = useState<EvidencePhase>(initialPhase);
  const [title, setTitle] = useState('');
  const [method, setMethod] = useState<EvidenceHttpMethod>(suggestion?.method ?? 'GET');
  const [url, setUrl] = useState(suggestion?.url ?? '');
  const [headers, setHeaders] = useState(suggestion?.headers ?? '');
  const [body, setBody] = useState(suggestion?.body ?? '');
  const [sql, setSql] = useState('');
  const [text, setText] = useState('');
  const [connections, setConnections] = useState<DatabaseConnectionConfig[]>([]);
  const [connectionId, setConnectionId] = useState('');
  const [environments, setEnvironments] = useState<HttpEnvironment[]>([]);
  const [environmentId, setEnvironmentId] = useState('');
  const [checks, setChecks] = useState('');
  const [expected, setExpected] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [importNote, setImportNote] = useState<{ ok: boolean; text: string } | null>(null);

  // Variável TOKEN do ambiente escolhido: dá para usar "Bearer {{TOKEN}}" sem o segredo ir parar na evidência.
  const tokenVar = environments.find((e) => e.id === environmentId)?.variables.find((v) => v.enabled && v.key.toUpperCase() === 'TOKEN');
  const tokenHeader = tokenVar ? `Authorization: Bearer {{${tokenVar.key}}}` : '';
  const usesTokenHeader = !!tokenHeader && headers.split(/\r?\n/).some((l) => l.trim() === tokenHeader);
  const toggleTokenHeader = () => {
    const lines = headers.split(/\r?\n/).filter((l) => l.trim() && !/^authorization\s*:/i.test(l));
    setHeaders((usesTokenHeader ? lines : [tokenHeader, ...lines]).join('\n'));
  };

  /** Preenche método, URL, cabeçalhos e corpo a partir de um cURL (ou "GET url"). Devolve false se o texto não for uma requisição. */
  const importRequest = (raw: string): boolean => {
    const spec = parseCurlCommand(raw);
    if (!spec) return false;
    // Token igual ao do ambiente vira {{TOKEN}}; qualquer outro segredo em claro é mascarado ao gravar a prova.
    let importedHeaders = spec.headers;
    let swapped = false;
    if (tokenVar?.value) {
      importedHeaders = importedHeaders
        .split('\n')
        .map((l) => {
          const m = /^(authorization\s*:\s*bearer\s+)(.+)$/i.exec(l.trim());
          if (!m || m[2].trim() !== tokenVar.value.trim()) return l;
          swapped = true;
          return tokenHeader;
        })
        .join('\n');
    }
    const hasSecret = !swapped && /^(authorization|cookie|x-api-key|x-auth-token|apikey)\s*:/im.test(importedHeaders) && !/\{\{/.test(importedHeaders);
    setMethod(spec.method);
    setUrl(spec.url);
    setHeaders(importedHeaders);
    setBody(spec.body);
    const extras = [importedHeaders && `${importedHeaders.split('\n').length} cabeçalho(s)`, spec.body && 'corpo'].filter(Boolean).join(' e ');
    const tokenNote = swapped ? ` O token do ambiente foi trocado por {{${tokenVar?.key}}}.` : hasSecret ? ' A credencial vai na chamada, mas aparece mascarada no registro e no relatório.' : '';
    setImportNote({ ok: true, text: `Preenchido: ${spec.method} ${spec.url.length > 70 ? `${spec.url.slice(0, 70)}…` : spec.url}${extras ? ` com ${extras}` : ''}.${tokenNote}` });
    return true;
  };

  const onImportPaste = (value: string) => {
    if (!value.trim()) return;
    if (!importRequest(value)) setImportNote({ ok: false, text: 'Não reconheci como cURL. Cole o comando inteiro, começando por "curl", ou "GET http://...".' });
  };

  useEffect(() => {
    void api.listConnections().then((list) => {
      setConnections(list);
      setConnectionId((cur) => cur || (list.find((c) => c.isDefault) ?? list[0])?.id || '');
    });
    void api.listEnvironments().then((list) => {
      setEnvironments(list);
      const reused = suggestion?.environment ? list.find((e) => e.name === suggestion.environment) : undefined;
      setEnvironmentId((cur) => cur || (reused ?? list.find((e) => e.isDefault) ?? list[0])?.id || '');
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finish = (fields: BlockResult) => {
    void api.addBlock({ kind, phase, title: title || undefined, checks: checks.trim() || undefined, expected: (kind === 'sql' && expected.trim()) || undefined, ...fields });
    onClose(true);
  };

  const execute = async () => {
    setBusy(true);
    setError('');
    try {
      finish(kind === 'api' ? await api.runHttp({ method, url, headers, body, environmentId: environmentId || undefined }) : await api.runSql(connectionId, sql));
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  const registerOnly = () => {
    if (kind === 'text') return finish({ response: text });
    if (kind === 'sql') return finish({ request: sql, meta: '' });
    const head = [`${method} ${url.trim()}`, headers.trim(), body.trim() ? `\n${body.trim()}` : ''].filter(Boolean).join('\n');
    finish({ request: head, meta: '' });
  };

  const canRun = kind === 'api' ? !!url.trim() : kind === 'sql' ? !!sql.trim() && !!connectionId : false;
  const canRegister = kind === 'api' ? !!url.trim() : kind === 'sql' ? !!sql.trim() : !!text.trim();

  return (
    <div className="border border-dashed border-border rounded-[10px] p-3 space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        {(Object.keys(BLOCK_KIND_LABEL) as EvidenceBlockKind[]).map((k) => {
          const Icon = KIND_ICON[k];
          return (
            <button key={k} type="button" className={`${BTN} ${kind === k ? 'bg-muted ring-1 ring-ring' : ''}`} onClick={() => setKind(k)}>
              <Icon className="w-3.5 h-3.5" /> {BLOCK_KIND_LABEL[k]}
            </button>
          );
        })}
        <select
          className={`${FIELD} h-8 max-w-[120px]`}
          value={phase}
          title="Evidência: prova única. Antes/Depois: comparar o resultado antes e depois da correção, lado a lado."
          onChange={(e) => setPhase(e.target.value as EvidencePhase)}
        >
          {(Object.keys(PHASE_LABEL) as EvidencePhase[]).map((p) => (
            <option key={p} value={p}>
              {PHASE_LABEL[p]}
            </option>
          ))}
        </select>
        <input className={`${FIELD} h-8 max-w-[220px]`} placeholder="Título (opcional)" value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>

      {kind === 'api' && (
        <div className="space-y-2">
          <div className="space-y-1">
            <textarea
              className={`${MONO} h-9 min-h-9`}
              rows={1}
              placeholder="Cole aqui um cURL (Copiar como cURL do navegador ou do Postman): preenche tudo abaixo"
              onPaste={(e) => {
                e.preventDefault();
                onImportPaste(e.clipboardData.getData('text'));
              }}
              onChange={(e) => (e.target.value = '')}
            />
            {importNote && <p className={`text-xs ${importNote.ok ? 'text-success' : 'text-danger'}`}>{importNote.text}</p>}
          </div>
          {environments.length > 0 && (
            <select className={`${FIELD} h-8`} value={environmentId} onChange={(e) => setEnvironmentId(e.target.value)} title="Ambiente do API Studio: resolve {{variáveis}} na URL, cabeçalhos e corpo">
              <option value="">Sem ambiente (URL completa)</option>
              {environments.map((e) => (
                <option key={e.id} value={e.id}>
                  Ambiente: {e.name}
                </option>
              ))}
            </select>
          )}
          <div className="flex gap-2">
            <select className={`${FIELD} h-8 max-w-[100px]`} value={method} onChange={(e) => setMethod(e.target.value as EvidenceHttpMethod)}>
              {EVIDENCE_HTTP_METHODS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
            <textarea
              className={`${MONO} min-h-8`}
              rows={2}
              spellCheck={false}
              placeholder="https://servidor/api/recurso?filtro=1 (ou cole um cURL)"
              value={url}
              onChange={(e) => setUrl(e.target.value.replace(/[\r\n]+/g, ''))}
              onPaste={(e) => {
                const pasted = e.clipboardData.getData('text');
                if (/^\s*curl(\.exe)?\s/i.test(pasted) && importRequest(pasted)) e.preventDefault();
              }}
            />
          </div>
          <textarea className={MONO} rows={2} placeholder={'Cabeçalhos, um por linha (Authorization: Bearer ...)'} value={headers} onChange={(e) => setHeaders(e.target.value)} />
          {tokenVar ? (
            <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
              <input type="checkbox" checked={usesTokenHeader} onChange={toggleTokenHeader} />
              Autenticar com o token do ambiente (<code className="font-mono">{tokenHeader}</code>; o valor real não é gravado)
            </label>
          ) : (
            <p className="text-2xs text-muted-foreground">
              Credenciais digitadas aqui são mascaradas no registro e no relatório. Para autenticar sem expor, use um ambiente do API Studio com a variável TOKEN.
            </p>
          )}
          <textarea className={MONO} rows={3} placeholder="Corpo (JSON ou texto)" value={body} onChange={(e) => setBody(e.target.value)} />
        </div>
      )}
      {kind === 'sql' && (
        <div className="space-y-2">
          <select className={`${FIELD} h-8`} value={connectionId} onChange={(e) => setConnectionId(e.target.value)}>
            {connections.length === 0 && <option value="">Nenhuma conexão cadastrada (dá para registrar sem executar)</option>}
            {connections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.type})
              </option>
            ))}
          </select>
          <textarea className={MONO} rows={4} placeholder="SELECT ... (só leitura roda aqui)" value={sql} onChange={(e) => setSql(e.target.value)} />
        </div>
      )}
      {kind === 'text' && <textarea className={MONO} rows={4} placeholder="Log, saída de comando, observação..." value={text} onChange={(e) => setText(e.target.value)} />}
      {kind === 'sql' && <ExpectedField value={expected} onChange={setExpected} />}
      {kind !== 'text' && <ChecksField kind={kind} value={checks} onChange={setChecks} />}

      {error && <p className="text-xs text-danger">{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {kind !== 'text' && (
          <button type="button" className={BTN_PRIMARY} disabled={busy || !canRun} onClick={() => void execute()}>
            <Play className="w-3.5 h-3.5" /> {busy ? 'Executando…' : kind === 'api' ? 'Chamar API e anexar ao passo' : 'Executar consulta e anexar ao passo'}
          </button>
        )}
        <button type="button" className={BTN} disabled={busy || !canRegister} onClick={registerOnly}>
          <Plus className="w-3.5 h-3.5" /> {kind === 'text' ? 'Anexar ao passo' : 'Só anexar (vou colar o resultado)'}
        </button>
        <button type="button" className={BTN} onClick={() => onClose(false)}>
          Cancelar
        </button>
      </div>
    </div>
  );
};
