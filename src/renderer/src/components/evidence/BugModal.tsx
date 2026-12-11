import React, { useEffect, useMemo, useState } from 'react';
import { Bug, ExternalLink, Paperclip } from 'lucide-react';
import { normalizeJiraKey, type EvidenceSession, type EvidenceStep } from '../../../../shared/evidenceTypes';
import { buildBugDescription, buildBugSummary, type EvidenceBugContext, type EvidenceBugInput, type EvidenceBugResult } from '../../../../shared/evidenceBug';
import { Modal } from '../ui/Modal';

const INPUT = 'h-10 px-3 border border-input rounded-[10px] bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring w-full';
const TEXTAREA = 'px-3 py-2 border border-input rounded-[10px] bg-card text-xs font-mono text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring w-full resize-y';
const BTN =
  'h-10 px-3 border border-border rounded-[10px] bg-card hover:bg-muted text-sm font-medium text-foreground flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
const BTN_PRIMARY =
  'h-10 px-4 rounded-[10px] bg-primary text-primary-foreground hover:bg-primary/90 text-sm font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
const LABEL = 'text-xs font-medium text-muted-foreground';

/** Última issue principal usada nesta evidência (a tarefa pode ser um caso do Zephyr, que não serve de pai). */
const parentStorageKey = (sessionId: string) => `evidence.bugParent.${sessionId}`;

export interface BugModalProps {
  session: EvidenceSession;
  step: EvidenceStep;
  onClose: () => void;
  bugContext: (parentKey: string, typeId?: string) => Promise<EvidenceBugContext>;
  createBug: (input: EvidenceBugInput) => Promise<EvidenceBugResult>;
}

/** Bug como subtarefa da issue principal, montado da evidência. O QA confere tudo e só então o Hub envia ao Jira. */
export const BugModal: React.FC<BugModalProps> = ({ session, step, onClose, bugContext, createBug }) => {
  const [parent, setParent] = useState(() => localStorage.getItem(parentStorageKey(session.id)) ?? (normalizeJiraKey(session.task) ? session.task.trim().toUpperCase() : ''));
  const [ctx, setCtx] = useState<EvidenceBugContext | null>(null);
  const [loading, setLoading] = useState(false);
  const [typeId, setTypeId] = useState('');
  const [summary, setSummary] = useState(() => buildBugSummary(session, step));
  const [description, setDescription] = useState(() => buildBugDescription(session, step));
  const [assignee, setAssignee] = useState('');
  const [values, setValues] = useState<Record<string, string | string[]>>({});
  const [attachMedia, setAttachMedia] = useState(true);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<EvidenceBugResult | null>(null);
  const parentKey = normalizeJiraKey(parent);
  const media = [step.screenshot, step.video].filter(Boolean) as string[];

  // Lê a issue principal, os tipos de subtarefa e os campos obrigatórios. Debounce: o QA ainda pode estar digitando.
  useEffect(() => {
    setCtx(null);
    if (!parentKey) return undefined;
    let alive = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      void bugContext(parentKey, typeId || undefined)
        .then((c) => {
          if (!alive) return;
          setCtx(c);
          if (c.success) {
            if (c.typeId && c.typeId !== typeId) setTypeId(c.typeId);
            setAssignee((prev) => prev || c.parentAssignee?.name || '');
          }
        })
        .finally(() => alive && setLoading(false));
    }, 400);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parentKey, typeId]);

  const missing = useMemo(() => (ctx?.fields ?? []).filter((f) => !f.options || !values[f.id] || (Array.isArray(values[f.id]) && values[f.id].length === 0)), [ctx, values]);
  const unsupported = (ctx?.fields ?? []).filter((f) => !f.options);
  const canSend = !sending && !result?.bugKey && !!ctx?.success && !!summary.trim() && missing.length === 0;

  const send = async () => {
    if (!parentKey || !ctx?.typeId) return;
    setSending(true);
    try {
      localStorage.setItem(parentStorageKey(session.id), parentKey);
      const r = await createBug({ stepId: step.id, parentKey, issueTypeId: ctx.typeId, summary, description, assignee, fieldValues: values, attachMedia, confirmed: true });
      setResult(r);
    } catch (err) {
      setResult({ success: false, error: err instanceof Error ? err.message : String(err) });
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      dismissible={!sending}
      title="Abrir bug no Jira"
      description="O bug é criado como subtarefa da issue principal, com os dados deste passo. Confira e edite antes de enviar."
      footer={
        <>
          <button type="button" className={BTN} disabled={sending} onClick={onClose}>
            {result?.bugKey ? 'Fechar' : 'Cancelar'}
          </button>
          {!result?.bugKey && (
            <button type="button" className={BTN_PRIMARY} disabled={!canSend} onClick={() => void send()}>
              <Bug className="w-4 h-4" /> {sending ? 'Criando…' : `Criar bug${parentKey ? ` em ${parentKey}` : ''}`}
            </button>
          )}
        </>
      }
    >
      <div className="space-y-4 pb-2">
        {result?.bugKey && (
          <div className="rounded-[10px] border border-green-600/40 bg-green-600/10 px-3 py-2 text-sm text-foreground">
            Bug <b>{result.bugKey}</b> criado.{' '}
            {result.url && (
              <a className="underline inline-flex items-center gap-1" href={result.url} target="_blank" rel="noreferrer">
                Abrir no Jira <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            {result.attached && result.attached.length > 0 && <span className="text-muted-foreground"> · anexos: {result.attached.join(', ')}</span>}
            {result.error && <p className="text-xs text-amber-700 mt-1">{result.error}</p>}
          </div>
        )}
        {result && !result.bugKey && result.error && <p className="text-xs rounded-[10px] border border-red-600/40 bg-red-600/10 text-red-700 px-3 py-2" role="alert">{result.error}</p>}

        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="bug-parent" className={LABEL}>Issue principal</label>
            <input id="bug-parent" data-autofocus className={INPUT} placeholder="Ex.: DDWMISSI-6147" value={parent} disabled={sending || !!result?.bugKey} onChange={(e) => setParent(e.target.value)} />
            {loading && <p className="text-xs text-muted-foreground">Consultando o Jira…</p>}
            {!loading && ctx?.success && <p className="text-xs text-muted-foreground">{ctx.parentKey}: {ctx.parentSummary}</p>}
            {!loading && ctx && !ctx.success && <p className="text-xs text-red-600">{ctx.error}</p>}
            {!parentKey && parent.trim() && <p className="text-xs text-red-600">Chave inválida (ex.: DDWMISSI-6147).</p>}
          </div>
          <div className="space-y-1.5">
            <label htmlFor="bug-type" className={LABEL}>Tipo da subtarefa</label>
            <select id="bug-type" className={INPUT} value={ctx?.typeId ?? ''} disabled={!ctx?.success || sending} onChange={(e) => setTypeId(e.target.value)}>
              {(ctx?.types ?? []).map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <label htmlFor="bug-summary" className={LABEL}>Título</label>
            <input id="bug-summary" className={INPUT} maxLength={255} value={summary} disabled={sending} onChange={(e) => setSummary(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="bug-assignee" className={LABEL}>Responsável (login do Jira)</label>
            <input id="bug-assignee" className={INPUT} placeholder="Vazio: sem responsável" value={assignee} disabled={sending} onChange={(e) => setAssignee(e.target.value)} />
            {ctx?.parentAssignee && <p className="text-xs text-muted-foreground">Sugerido: responsável da issue principal ({ctx.parentAssignee.displayName ?? ctx.parentAssignee.name}).</p>}
          </div>
          {(ctx?.fields ?? [])
            .filter((f) => f.options)
            .map((f) => (
              <div key={f.id} className="space-y-1.5">
                <label htmlFor={`bug-f-${f.id}`} className={LABEL}>{f.name} *</label>
                <select
                  id={`bug-f-${f.id}`}
                  className={INPUT}
                  value={Array.isArray(values[f.id]) ? (values[f.id] as string[])[0] ?? '' : (values[f.id] as string) ?? ''}
                  disabled={sending}
                  onChange={(e) => setValues((v) => ({ ...v, [f.id]: f.multiple ? [e.target.value] : e.target.value }))}
                >
                  <option value="">Escolha…</option>
                  {f.options!.map((o) => (
                    <option key={o.id} value={o.id}>{o.name}</option>
                  ))}
                </select>
              </div>
            ))}
        </div>
        {unsupported.length > 0 && (
          <p className="text-xs rounded-[10px] border border-amber-500/40 bg-amber-500/10 text-amber-800 px-3 py-2">
            O Jira exige campos que o Hub ainda não sabe preencher: {unsupported.map((f) => f.name).join(', ')}. Crie este bug direto no Jira ou peça para tornar o campo opcional na subtarefa.
          </p>
        )}

        <div className="space-y-1.5">
          <label htmlFor="bug-description" className={LABEL}>Descrição (formato do Jira)</label>
          <textarea id="bug-description" className={TEXTAREA} rows={14} value={description} disabled={sending} onChange={(e) => setDescription(e.target.value)} />
          {!step.actual?.trim() && <p className="text-xs text-amber-700">O passo não tem "O que aconteceu". Descreva o resultado obtido aqui ou no passo antes de abrir o bug.</p>}
        </div>

        <div className="space-y-1.5">
          <div className={LABEL}>Anexos</div>
          {media.length ? (
            <label className="text-[13px] text-foreground flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={attachMedia} disabled={sending} onChange={(e) => setAttachMedia(e.target.checked)} />
              <Paperclip className="w-3.5 h-3.5 text-muted-foreground" /> Anexar {media.join(' e ')} (vídeo até 50 MB)
            </label>
          ) : (
            <p className="text-xs text-muted-foreground">Este passo não tem print nem vídeo.</p>
          )}
        </div>
      </div>
    </Modal>
  );
};
