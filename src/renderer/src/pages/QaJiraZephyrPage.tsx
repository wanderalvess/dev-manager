import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Plug } from 'lucide-react';
import { QA_PROMPT_LABELS, buildQaPrompt, type QaPromptKind } from '../../../shared/qaPrompts';

const INPUT = 'h-10 px-3 border border-input rounded-[10px] bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring w-full';
const TEXTAREA = 'px-3 py-2 border border-input rounded-[10px] bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring w-full resize-y';
const BTN_PRIMARY = 'h-10 px-4 rounded-[10px] bg-primary text-primary-foreground hover:bg-primary/90 text-sm font-medium flex items-center gap-1.5 cursor-pointer';
const CHIP = 'h-9 px-3 rounded-[10px] border text-sm font-medium cursor-pointer transition-colors';
const LABEL = 'text-xs font-medium text-muted-foreground';

const KINDS: QaPromptKind[] = ['bug', 'casos', 'automacao', 'fim-a-fim'];

/** Gera o prompt para o Copilot do VS Code. Não precisa de servidor MCP: o QA cola e o Copilot faz o resto. */
export const QaJiraZephyrPage: React.FC<{ isActive?: boolean }> = () => {
  const [kind, setKind] = useState<QaPromptKind>('bug');
  const [issue, setIssue] = useState('');
  const [developer, setDeveloper] = useState('');
  const [description, setDescription] = useState('');
  const [cycle, setCycle] = useState('');
  const [copied, setCopied] = useState(false);
  const [mcpCount, setMcpCount] = useState<number | null>(null);

  useEffect(() => {
    window.electronAPI.qaMcpList().then((list) => setMcpCount(list.length)).catch(() => setMcpCount(null));
  }, []);

  const prompt = useMemo(() => buildQaPrompt(kind, { issue, developer, description, cycle }), [kind, issue, developer, description, cycle]);

  const copy = async () => {
    await navigator.clipboard.writeText(prompt);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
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
    </div>
  );
};
