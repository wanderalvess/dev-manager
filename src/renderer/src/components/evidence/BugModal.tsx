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

type BugMode = 'together' | 'separate';

export interface BugModalProps {
  session: EvidenceSession;
  /** Passo em que o QA clicou: começa marcado. Os outros reprovados sem bug aparecem para escolher. */
  step: EvidenceStep;
  onClose: () => void;
  bugContext: (parentKey: string, typeId?: string) => Promise<EvidenceBugContext>;
  createBug: (input: EvidenceBugInput) => Promise<EvidenceBugResult>;
}

/** Bug como subtarefa da issue principal, montado da evidência. O QA confere tudo e só então o Hub envia ao Jira. */
export const BugModal: React.FC<BugModalProps> = ({ session, step, onClose, bugContext, createBug }) => {
  // Reprovados ainda sem bug quando o modal abriu, na ordem da evidência. Fica fixo: cada bug criado recarrega a
  // sessão, e a lista não pode encolher no meio do envio (o que já foi criado aparece em "results").
  const [candidates] = useState(() => {
    const list = session.steps.filter((s) => s.result === 'failed' && !s.bugKey);
    return list.some((s) => s.id === step.id) ? list : [step, ...list];
  });
  const [selected, setSelected] = useState<string[]>(() => [step.id]);
  const [mode, setMode] = useState<BugMode>('together');
  const chosen = candidates.filter((s) => selected.includes(s.id));
  const separate = mode === 'separate' && chosen.length > 1;
  const [parent, setParent] = useState(() => localStorage.getItem(parentStorageKey(session.id)) ?? (normalizeJiraKey(session.task) ? session.task.trim().toUpperCase() : ''));
  const [ctx, setCtx] = useState<EvidenceBugContext | null>(null);
  const [loading, setLoading] = useState(false);
  const [typeId, setTypeId] = useState('');
  const [summary, setSummary] = useState(() => buildBugSummary(session, step));
  const [description, setDescription] = useState(() => buildBugDescription(session, step));
  // Um bug por passo: título editável de cada um; a descrição de cada bug sai do próprio passo.
  const [summaries, setSummaries] = useState<Record<string, string>>({});
  const [results, setResults] = useState<{ stepId: string; result: EvidenceBugResult }[]>([]);
  const [assignee, setAssignee] = useState('');
  const [values, setValues] = useState<Record<string, string | string[]>>({});
  const [attachMedia, setAttachMedia] = useState(true);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<EvidenceBugResult | null>(null);
  const parentKey = normalizeJiraKey(parent);
  const media = chosen.flatMap((s) => [s.screenshot, s.video]).filter(Boolean) as string[];
  const done = !!result?.bugKey || (results.length > 0 && results.every((r) => r.result.bugKey));

  // Rascunho segue a escolha: ao marcar/desmarcar passos ou trocar o modo, o texto é refeito (edições anteriores se perdem).
  useEffect(() => {
    if (!chosen.length) return;
    setSummary(buildBugSummary(session, chosen));
    setDescription(buildBugDescription(session, chosen));
    setSummaries(Object.fromEntries(chosen.map((s) => [s.id, buildBugSummary(session, s)])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected.join(','), mode]);

  const toggle = (id: string, on: boolean) => setSelected((prev) => candidates.filter((c) => (c.id === id ? on : prev.includes(c.id))).map((c) => c.id));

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
  const titlesOk = separate ? chosen.every((s) => (summaries[s.id] ?? '').trim()) : !!summary.trim();
  const canSend = !sending && !done && chosen.length > 0 && !!ctx?.success && titlesOk && missing.length === 0;

  const send = async () => {
    if (!parentKey || !ctx?.typeId) return;
    setSending(true);
    const base = { parentKey, issueTypeId: ctx.typeId, assignee, fieldValues: values, attachMedia, confirmed: true as const };
    try {
      localStorage.setItem(parentStorageKey(session.id), parentKey);
      if (!separate) {
        setResult(await createBug({ ...base, stepIds: chosen.map((s) => s.id), summary, description }));
        return;
      }
      // Um por vez, na ordem: se um falhar, os já criados continuam valendo e aparecem na lista.
      const out = results.filter((r) => r.result.bugKey);
      for (const s of chosen) {
        if (out.some((r) => r.stepId === s.id)) continue;
        let r: EvidenceBugResult;
        try {
          r = await createBug({ ...base, stepIds: [s.id], summary: summaries[s.id] ?? buildBugSummary(session, s), description: buildBugDescription(session, s) });
        } catch (err) {
          r = { success: false, error: err instanceof Error ? err.message : String(err) };
        }
        out.push({ stepId: s.id, result: r });
        setResults([...out]);
      }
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
      closeOnEscape={false}
      closeOnBackdrop={false}
      title="Abrir bug no Jira"
      description="O bug é criado como subtarefa da issue principal, com os dados dos passos reprovados. Confira e edite antes de enviar."
      footer={
        <>
          <button type="button" className={BTN} disabled={sending} onClick={onClose}>
            {done ? 'Fechar' : 'Cancelar'}
          </button>
          {!done && (
            <button type="button" className={BTN_PRIMARY} disabled={!canSend} onClick={() => void send()}>
              <Bug className="w-4 h-4" /> {sending ? 'Criando…' : separate ? `Criar ${chosen.length} bugs${parentKey ? ` em ${parentKey}` : ''}` : `Criar bug${parentKey ? ` em ${parentKey}` : ''}`}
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

        {results.length > 0 && (
          <ul className="rounded-[10px] border border-border px-3 py-2 text-sm space-y-1">
            {results.map(({ stepId, result: r }) => {
              const st = chosen.find((s) => s.id === stepId) ?? session.steps.find((s) => s.id === stepId);
              return (
                <li key={stepId} className={r.bugKey ? 'text-foreground' : 'text-red-700'}>
                  {r.bugKey ? (
                    <>
                      <b>{r.bugKey}</b> · {st?.title}
                      {r.url && (
                        <a className="ml-1 underline inline-flex items-center gap-1" href={r.url} target="_blank" rel="noreferrer">
                          abrir <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {r.error && <span className="block text-xs text-amber-700">{r.error}</span>}
                    </>
                  ) : (
                    <>Não criado · {st?.title}: {r.error}</>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {candidates.length > 1 && !done && (
          <div className="space-y-2 rounded-[10px] border border-border bg-muted/20 p-3">
            <div className={LABEL}>Passos reprovados sem bug ({chosen.length} de {candidates.length} marcados)</div>
            <div className="space-y-1">
              {candidates.map((c) => (
                <label key={c.id} className="flex items-start gap-2 text-sm text-foreground cursor-pointer">
                  <input type="checkbox" className="mt-1" checked={selected.includes(c.id)} disabled={sending || results.length > 0} onChange={(e) => toggle(c.id, e.target.checked)} />
                  <span>
                    <span className="text-muted-foreground">Passo {session.steps.findIndex((s) => s.id === c.id) + 1}:</span> {c.title}
                    {c.actual?.trim() && <span className="text-muted-foreground"> · {c.actual.trim().slice(0, 80)}</span>}
                  </span>
                </label>
              ))}
            </div>
            {chosen.length > 1 && (
              <div role="radiogroup" aria-label="Como abrir os bugs" className="flex flex-wrap gap-4 pt-1">
                <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                  <input type="radio" name="bug-mode" checked={mode === 'together'} disabled={sending || results.length > 0} onChange={() => setMode('together')} />
                  Um bug com todos ({chosen.length} passos)
                </label>
                <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                  <input type="radio" name="bug-mode" checked={mode === 'separate'} disabled={sending || results.length > 0} onChange={() => setMode('separate')} />
                  Um bug por passo ({chosen.length} bugs)
                </label>
              </div>
            )}
            {chosen.length === 0 && <p className="text-xs text-red-600">Marque pelo menos um passo.</p>}
          </div>
        )}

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
          {separate ? (
            <div className="space-y-1.5 md:col-span-2">
              <div className={LABEL}>Título de cada bug</div>
              {chosen.map((c) => (
                <input
                  key={c.id}
                  aria-label={`Título do bug do passo ${c.title}`}
                  className={INPUT}
                  maxLength={255}
                  value={summaries[c.id] ?? ''}
                  disabled={sending || results.length > 0}
                  onChange={(e) => setSummaries((prev) => ({ ...prev, [c.id]: e.target.value }))}
                />
              ))}
            </div>
          ) : (
            <div className="space-y-1.5 md:col-span-2">
              <label htmlFor="bug-summary" className={LABEL}>Título</label>
              <input id="bug-summary" className={INPUT} maxLength={255} value={summary} disabled={sending} onChange={(e) => setSummary(e.target.value)} />
            </div>
          )}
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

        {separate ? (
          <details className="rounded-[10px] border border-border">
            <summary className="cursor-pointer px-3 py-2 text-xs font-medium text-muted-foreground">Descrições (uma por bug, montadas de cada passo)</summary>
            <div className="space-y-3 p-3 pt-0">
              {chosen.map((c) => (
                <pre key={c.id} className="whitespace-pre-wrap break-words rounded-[8px] bg-muted/40 p-2 text-xs font-mono text-foreground">{buildBugDescription(session, c)}</pre>
              ))}
            </div>
          </details>
        ) : (
          <div className="space-y-1.5">
            <label htmlFor="bug-description" className={LABEL}>Descrição (formato do Jira)</label>
            <textarea id="bug-description" className={TEXTAREA} rows={14} value={description} disabled={sending} onChange={(e) => setDescription(e.target.value)} />
          </div>
        )}
        {session.kind === 'qa' && chosen.some((c) => !c.actual?.trim()) && (
          <p className="text-xs text-amber-700">
            {chosen.length === 1 ? 'O passo não tem' : 'Há passo sem'} "O que aconteceu". Descreva o resultado obtido no passo antes de abrir o bug{separate ? '' : ' ou aqui na descrição'}.
          </p>
        )}

        <div className="space-y-1.5">
          <div className={LABEL}>Anexos</div>
          {media.length ? (
            <label className="text-[13px] text-foreground flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={attachMedia} disabled={sending} onChange={(e) => setAttachMedia(e.target.checked)} />
              <Paperclip className="w-3.5 h-3.5 text-muted-foreground" /> Anexar prints e vídeos {chosen.length > 1 ? 'dos passos' : 'do passo'}: {media.join(', ')} (vídeo até 50 MB)
            </label>
          ) : (
            <p className="text-xs text-muted-foreground">{chosen.length > 1 ? 'Os passos marcados não têm' : 'Este passo não tem'} print nem vídeo.</p>
          )}
        </div>
      </div>
    </Modal>
  );
};
