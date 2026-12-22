import React, { useState } from 'react';
import { AlertCircle, Check, Copy, ExternalLink, Loader2 } from 'lucide-react';
import type { SettingsTab } from '../settings/settingsSearchData';
import type { TdnDraft, useTdnDoc } from '../../hooks/docs/useTdnDoc';

type Field = 'title' | 'situation' | 'solution' | 'labels';

const BLOCKS: Array<{ id: Field; label: string; rows: number; empty: string }> = [
  { id: 'title', label: 'Título', rows: 1, empty: '' },
  { id: 'situation', label: 'Situação/Requisito', rows: 14, empty: 'Sem texto. Escreva aqui a situação ou o requisito.' },
  { id: 'solution', label: 'Solução', rows: 14, empty: 'A issue não diz qual foi a solução. Escreva aqui.' },
  { id: 'labels', label: 'Sugestão de rótulos', rows: 1, empty: 'Sem sugestão de rótulos.' }
];

const input =
  'w-full rounded-[10px] border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring';
const secondary =
  'inline-flex items-center gap-1.5 h-8 px-3 rounded-[10px] border border-border bg-card text-xs font-semibold text-foreground hover:bg-muted cursor-pointer disabled:opacity-50 disabled:cursor-default';

const Block: React.FC<{ block: (typeof BLOCKS)[number]; draft: TdnDraft; aiFailed: boolean; onChange: (value: string) => void }> = ({ block, draft, aiFailed, onChange }) => {
  const [copied, setCopied] = useState<'ok' | 'fail' | null>(null);
  const value = draft[block.id];
  const copy = async () => {
    const ok = await navigator.clipboard.writeText(value).then(
      () => true,
      () => false
    );
    setCopied(ok ? 'ok' : 'fail');
    setTimeout(() => setCopied(null), 2000);
  };
  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-3 mb-2">
        <label htmlFor={`tdn-${block.id}`} className="text-sm font-semibold text-foreground">
          {block.label}
        </label>
        <button type="button" className={secondary} disabled={!value.trim()} onClick={() => void copy()} aria-label={`Copiar ${block.label}`}>
          {copied === 'ok' ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
          <span aria-live="polite">{copied === 'ok' ? 'Copiado' : copied === 'fail' ? 'Não copiou' : 'Copiar'}</span>
        </button>
      </div>
      <textarea id={`tdn-${block.id}`} rows={block.rows} value={value} placeholder={aiFailed ? 'Não gerado. Escreva aqui.' : block.empty} onChange={(e) => onChange(e.target.value)} className={`${input} resize-y`} />
    </section>
  );
};

interface DocsTdnPanelProps {
  tdn: ReturnType<typeof useTdnDoc>;
  onOpenSettings?: (tab: SettingsTab) => void;
}

/** Documentação do TDN a partir da issue: quatro blocos para revisar e copiar. O Hub não publica no TDN. */
export const DocsTdnPanel: React.FC<DocsTdnPanelProps> = ({ tdn, onOpenSettings }) => {
  const { issueKey, setIssueKey, draft, edit, loading, error, aiNotice, generate } = tdn;
  const tokenProblem = Boolean(error && /token|401|403/i.test(error));
  return (
    <div className="flex-1 min-h-0 overflow-y-auto pr-1">
      <div className="space-y-3">
        <header>
          <h1 className="text-lg leading-tight font-bold tracking-tight text-foreground">Documentar uma issue no TDN</h1>
          <p className="text-xs text-muted-foreground">Informe a issue. O Hub lê o Jira e escreve os blocos para você revisar e colar no TDN.</p>
        </header>

        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void generate(issueKey);
          }}
        >
          <input
            value={issueKey}
            onChange={(e) => setIssueKey(e.target.value)}
            disabled={loading}
            aria-label="Chave da issue"
            placeholder="Ex.: DDPDV-31566"
            className={`${input} max-w-60 h-10 font-mono`}
          />
          <button
            type="submit"
            disabled={loading || !issueKey.trim()}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-[10px] bg-primary text-primary-foreground text-sm font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-default"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading ? 'Gerando…' : draft ? 'Gerar de novo' : 'Gerar'}
          </button>
        </form>

        {error && (
          <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-danger">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden /> <span className="break-words min-w-0">{error}</span>
            {tokenProblem && onOpenSettings && (
              <button type="button" className={secondary} onClick={() => onOpenSettings('tokens')}>
                Abrir Integrações &amp; Tokens
              </button>
            )}
          </div>
        )}

        {draft && (
          <>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              <span>
                Rascunho de <span className="font-mono font-semibold text-foreground">{draft.issueKey}</span>. Confira se está coerente com a entrega antes de publicar.
              </span>
              <button type="button" className={secondary} onClick={() => void window.electronAPI.openExternal(draft.url)}>
                <ExternalLink className="w-3.5 h-3.5" /> Abrir no Jira
              </button>
            </div>
            {aiNotice && (
              <div role="status" className="flex flex-wrap items-center gap-2 rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-foreground">
                <span className="break-words min-w-0">{aiNotice.text}</span>
                {aiNotice.missing && onOpenSettings && (
                  <button type="button" className={secondary} onClick={() => onOpenSettings('ai')}>
                    Configurar a IA
                  </button>
                )}
              </div>
            )}
            <div className="grid gap-3 lg:grid-cols-2">
              {BLOCKS.map((block) => (
                <div key={block.id} className={block.rows === 1 ? 'lg:col-span-2' : undefined}>
                  <Block block={block} draft={draft} aiFailed={Boolean(aiNotice)} onChange={(value) => edit({ [block.id]: value })} />
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
