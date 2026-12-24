import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Send } from 'lucide-react';
import { QA_PROMPT_LABELS, buildQaPrompt, missingQaPromptFields, type QaPromptKind } from '../../../../shared/qaPrompts';
import type { McpServerView } from '../../../../shared/mcpHub';
import { COPILOT_CLI_USAGE_WARNING } from '../../../../shared/types';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard';
import { settingsPath } from '../../utils/settingsPath';
import { BTN_PRIMARY, BTN_SECONDARY, CARD, CHIP, errorText, INPUT, LABEL, TEXTAREA } from './styles';

const KINDS: QaPromptKind[] = ['bug', 'casos', 'automacao', 'fim-a-fim'];

/** Gera o prompt para o Copilot do VS Code. Não precisa de servidor MCP: o QA cola e o Copilot faz o resto. */
export const QaPromptPanel: React.FC<{ isActive?: boolean; onOpenTokenSettings?: () => void }> = ({ isActive = true, onOpenTokenSettings }) => {
  const [kind, setKind] = useState<QaPromptKind>('bug');
  const [issue, setIssue] = useState('');
  const [developer, setDeveloper] = useState('');
  const [description, setDescription] = useState('');
  const [cycle, setCycle] = useState('');
  const { copy, copiedKey } = useCopyToClipboard(1500);
  const copied = copiedKey !== null;
  const [servers, setServers] = useState<McpServerView[] | null>(null);
  const [serversError, setServersError] = useState('');
  const known = useRef<Set<string>>(new Set());
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  // Relê ao voltar para a tela: o servidor pode ter sido cadastrado agora em Configurações
  useEffect(() => {
    if (!isActive) return;
    window.electronAPI
      .qaMcpList()
      .then((list) => {
        setServers(list);
        setServersError('');
        // Mantém o que o QA marcou; só os servidores novos entram marcados
        const before = known.current;
        setSelected((prev) => new Set(list.filter((s) => (before.has(s.id) ? prev.has(s.id) : s.enabled)).map((s) => s.id)));
        known.current = new Set(list.map((s) => s.id));
      })
      .catch((err) => {
        setServers(null);
        setServersError(errorText(err));
      });
  }, [isActive]);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const openInteractive = async () => {
    setResult(null);
    let res: { success: boolean; error?: string };
    try {
      res = await window.electronAPI.qaMcpOpenInteractive(prompt, [...selected]);
    } catch (err) {
      return setResult({ ok: false, text: errorText(err) });
    }
    if (!res.success) setResult({ ok: false, text: res.error ?? 'Não foi possível abrir o Copilot.' });
    else setResult({ ok: true, text: 'Copilot aberto numa janela do PowerShell. As confirmações do Zephyr aparecem lá; responda por ali.' });
  };

  const send = async () => {
    setSending(true);
    setResult(null);
    try {
      const res = await window.electronAPI.qaMcpRun(prompt, [...selected]);
      setResult(res.success ? { ok: true, text: res.text } : { ok: false, text: res.error ?? 'Falha ao executar.' });
    } catch (err) {
      setResult({ ok: false, text: errorText(err) });
    } finally {
      setSending(false);
    }
  };

  const prompt = useMemo(() => buildQaPrompt(kind, { issue, developer, description, cycle }), [kind, issue, developer, description, cycle]);

  const missing = missingQaPromptFields(kind, { issue, developer, description, cycle });
  const blocker = missing.length ? `Preencha antes de enviar: ${missing.join(', ')}.` : selected.size === 0 ? 'Marque pelo menos um servidor MCP.' : '';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:h-full lg:min-h-0">
      <section aria-label="Dados do prompt" className={`${CARD} flex flex-col lg:min-h-0 lg:overflow-y-auto`}>
        <p className="text-sm text-muted-foreground">Preencha os dados. Os campos entre {'{ }'} no prompt são os que faltam.</p>

        <div className="flex flex-wrap gap-2">
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={`${CHIP} ${kind === k ? 'border-primary bg-primary/10 text-foreground' : 'border-border bg-card text-muted-foreground hover:text-foreground'}`}
            >
              {QA_PROMPT_LABELS[k]}
            </button>
          ))}
        </div>

        <div className="flex-1 flex flex-col gap-3">
          <div className="space-y-1">
            <div className={LABEL}>Issue (URL ou chave)</div>
            <input className={INPUT} placeholder="https://jira.exemplo.com/browse/PROJ-1234" value={issue} onChange={(e) => setIssue(e.target.value)} />
          </div>
          {kind === 'bug' && (
            <div className="space-y-1">
              <div className={LABEL}>Responsável</div>
              <input className={INPUT} placeholder="nome.sobrenome" value={developer} onChange={(e) => setDeveloper(e.target.value)} />
            </div>
          )}
          {kind === 'automacao' && (
            <div className="space-y-1">
              <div className={LABEL}>Ciclo de teste (URL)</div>
              <input className={INPUT} placeholder="https://jira.exemplo.com/secure/Tests.jspa#/testPlayer/PROJ-1234" value={cycle} onChange={(e) => setCycle(e.target.value)} />
            </div>
          )}
          {(kind === 'bug' || kind === 'fim-a-fim') && (
            <div className="flex-1 flex flex-col gap-1">
              <div className={LABEL}>{kind === 'bug' ? 'Bugs em linguagem natural' : 'Funcionalidade para o fim a fim'}</div>
              <textarea className={`${TEXTAREA} flex-1 min-h-40`} value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
          )}
        </div>

      </section>

      <div className="flex flex-col gap-4 lg:min-h-0">
        <section aria-label="Prompt" className={`${CARD} flex flex-col lg:flex-1 lg:min-h-0`}>
          <div className="flex items-center justify-between">
            <div className={LABEL}>Prompt</div>
            <button type="button" onClick={() => void copy(prompt)} className={BTN_PRIMARY}>
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {copied ? 'Copiado' : 'Copiar prompt'}
            </button>
          </div>
          <pre className="lg:flex-1 min-h-24 overflow-y-auto whitespace-pre-wrap break-words rounded-[10px] border border-border bg-muted/40 p-4 text-sm text-foreground font-mono">{prompt}</pre>
        </section>

        <section aria-label="Enviar pelo MCP" className={`${CARD} shrink-0 lg:max-h-[60%] lg:overflow-y-auto`}>
          <div className={LABEL}>Enviar pelo MCP (o Copilot executa o prompt com as tools escolhidas)</div>
          {servers && servers.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {servers.map((s) => (
                <label key={s.id} className={`${CHIP} flex items-center gap-2 cursor-pointer ${selected.has(s.id) ? 'border-primary bg-primary/10 text-foreground' : 'border-border bg-card text-muted-foreground'}`}>
                  <input type="checkbox" checked={selected.has(s.id)} onChange={() => toggle(s.id)} />
                  {s.name}
                </label>
              ))}
            </div>
          ) : serversError ? (
            <p className="text-sm text-danger" role="alert">Não consegui ler os servidores MCP: {serversError}</p>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm text-muted-foreground">Nenhum servidor MCP cadastrado. Importe o mcp.json em {settingsPath('tokens')}.</p>
              {onOpenTokenSettings && (
                <button type="button" className={BTN_SECONDARY} onClick={onOpenTokenSettings}>
                  Abrir Integrações & Tokens
                </button>
              )}
            </div>
          )}
          <p className="text-xs text-warning">{COPILOT_CLI_USAGE_WARNING}</p>
          <p className="text-xs text-muted-foreground">
            Zephyr: criar casos e ciclos pede confirmação manual, e no envio automático ela é recusada. Para esses, use a aba "Publicar no Zephyr" ou o Copilot do VS Code.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className={BTN_PRIMARY} disabled={sending || !!blocker} title={blocker || undefined} onClick={() => void send()}>
              <Send className="w-3.5 h-3.5" /> {sending ? 'Enviando…' : 'Enviar pelo MCP'}
            </button>
            <button type="button" className={BTN_SECONDARY} disabled={sending || !!blocker} title={blocker || undefined} onClick={() => void openInteractive()}>
              Abrir no Copilot interativo
            </button>
            {sending && <span className="text-xs text-muted-foreground">Pode levar alguns minutos.</span>}
            {!sending && blocker && !!servers?.length && <span className="text-xs text-muted-foreground">{blocker}</span>}
          </div>
          {result && (
            <div className="space-y-1.5">
              <div className={LABEL}>{result.ok ? 'Resposta do Copilot' : 'Não foi possível enviar'}</div>
              <pre className={`whitespace-pre-wrap break-words rounded-[10px] border p-4 text-sm font-mono ${result.ok ? 'border-border bg-muted/40 text-foreground' : 'border-danger/40 bg-danger/10 text-danger'}`}>{result.text}</pre>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
