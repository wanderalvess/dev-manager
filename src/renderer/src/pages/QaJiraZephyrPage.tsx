import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Plug, Send } from 'lucide-react';
import { QA_PROMPT_LABELS, buildQaPrompt, missingQaPromptFields, type QaPromptKind } from '../../../shared/qaPrompts';
import type { McpServerView } from '../../../shared/mcpHub';
import { COPILOT_CLI_USAGE_WARNING } from '../../../shared/types';

const INPUT = 'h-10 px-3 border border-input rounded-[10px] bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring w-full';
const TEXTAREA = 'px-3 py-2 border border-input rounded-[10px] bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring w-full resize-y';
const BTN_PRIMARY = 'h-10 px-4 rounded-[10px] bg-primary text-primary-foreground hover:bg-primary/90 text-sm font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
const BTN_SECONDARY = 'h-10 px-4 rounded-[10px] border border-border bg-card hover:bg-muted text-foreground text-sm font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
const CHIP = 'h-9 px-3 rounded-[10px] border text-sm font-medium cursor-pointer transition-colors';
const LABEL = 'text-xs font-medium text-muted-foreground';

const errorText = (err: unknown): string => (err instanceof Error ? err.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') : String(err));

const KINDS: QaPromptKind[] = ['bug', 'casos', 'automacao', 'fim-a-fim'];

/** Gera o prompt para o Copilot do VS Code. Não precisa de servidor MCP: o QA cola e o Copilot faz o resto. */
export const QaJiraZephyrPage: React.FC<{ isActive?: boolean }> = ({ isActive = true }) => {
  const [kind, setKind] = useState<QaPromptKind>('bug');
  const [issue, setIssue] = useState('');
  const [developer, setDeveloper] = useState('');
  const [description, setDescription] = useState('');
  const [cycle, setCycle] = useState('');
  const [copied, setCopied] = useState(false);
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

  const mcpCount = servers ? servers.length : null;

  const prompt = useMemo(() => buildQaPrompt(kind, { issue, developer, description, cycle }), [kind, issue, developer, description, cycle]);

  const missing = missingQaPromptFields(kind, { issue, developer, description, cycle });
  const blocker = missing.length ? `Preencha antes de enviar: ${missing.join(', ')}.` : selected.size === 0 ? 'Marque pelo menos um servidor MCP.' : '';

  const copy = async () => {
    await navigator.clipboard.writeText(prompt);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="h-full overflow-y-auto bg-background">
    <div className="p-6 space-y-5 max-w-4xl mx-auto">
      <div>
        <h1 className="text-xl font-semibold text-foreground flex items-center gap-2">
          <Plug className="w-5 h-5" /> Jira & Zephyr
        </h1>
        <p className="text-sm text-muted-foreground">
          Monte o prompt e cole no Copilot do VS Code. Os campos entre {'{ }'} são os que faltam preencher.
        </p>
        {mcpCount !== null && (
          <p className="text-xs text-muted-foreground mt-1">
            {mcpCount > 0
              ? `${mcpCount} servidor(es) MCP cadastrado(s) em Configurações › Integrações & Tokens.`
              : 'Nenhum servidor MCP cadastrado. Importe o mcp.json em Configurações › Integrações & Tokens.'}
          </p>
        )}
      </div>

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

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <div className={LABEL}>Issue (URL ou chave)</div>
          <input className={INPUT} placeholder="https://jiraproducao.totvs.com.br/browse/DDWMISSI-5712" value={issue} onChange={(e) => setIssue(e.target.value)} />
        </div>
        {kind === 'bug' && (
          <div className="space-y-1">
            <div className={LABEL}>Responsável</div>
            <input className={INPUT} placeholder="wanderson.alves" value={developer} onChange={(e) => setDeveloper(e.target.value)} />
          </div>
        )}
        {kind === 'automacao' && (
          <div className="space-y-1 col-span-2">
            <div className={LABEL}>Ciclo de teste (URL)</div>
            <input className={INPUT} placeholder="https://jiraproducao.totvs.com.br/secure/Tests.jspa#/testPlayer/DDWMISSI-5712" value={cycle} onChange={(e) => setCycle(e.target.value)} />
          </div>
        )}
        {(kind === 'bug' || kind === 'fim-a-fim') && (
          <div className="space-y-1 col-span-2">
            <div className={LABEL}>{kind === 'bug' ? 'Bugs em linguagem natural' : 'Funcionalidade para o fim a fim'}</div>
            <textarea className={TEXTAREA} rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <div className={LABEL}>Prompt</div>
          <button type="button" onClick={() => void copy()} className={BTN_PRIMARY}>
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {copied ? 'Copiado' : 'Copiar prompt'}
          </button>
        </div>
        <pre className="whitespace-pre-wrap break-words rounded-[10px] border border-border bg-muted/40 p-4 text-sm text-foreground font-mono">{prompt}</pre>
      </div>

      <div className="space-y-3 rounded-[14px] border border-border bg-card p-4">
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
          <p className="text-sm text-muted-foreground">Sem servidor MCP para usar. Importe o mcp.json em Configurações › Integrações & Tokens.</p>
        )}
        <p className="text-xs text-warning">{COPILOT_CLI_USAGE_WARNING}</p>
        <p className="text-xs text-muted-foreground">
          Zephyr: criar casos e ciclos pede confirmação manual, e no envio automático ela é recusada. Para esses, use "Copiar prompt" e rode no Copilot do VS Code.
        </p>
        <div className="flex items-center gap-3">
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
      </div>
    </div>
    </div>
  );
};
