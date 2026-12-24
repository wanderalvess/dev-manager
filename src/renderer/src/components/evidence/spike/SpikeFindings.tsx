import { Plus, Trash2 } from 'lucide-react';
import React from 'react';
import { SPIKE_PROOFS, SPIKE_PROOF_LABEL, type SpikeDocument, type SpikeDocumentInput, type SpikeFinding } from '../../../../../shared/spikeDocument';
import type { SpikeStepSummary } from '../../../../../shared/spikeView';
import { BTN_SM, ICON_BTN, INPUT, LABEL, TEXTAREA, newId } from './spikeUi';

const PROOF_STYLE: Record<SpikeFinding['proof'], string> = {
  proven: 'bg-success/15 text-success',
  api_only: 'bg-warning/15 text-warning',
  previous_test: 'bg-warning/15 text-warning',
  code: 'bg-info/15 text-info',
  unverified: 'bg-danger/15 text-danger'
};

const Field: React.FC<{ label: string; value: string | undefined; placeholder: string; onChange: (v: string) => void; rows?: number }> = ({ label, value, placeholder, onChange, rows = 3 }) => (
  <label className="block space-y-1">
    <span className={LABEL}>{label}</span>
    <textarea className={TEXTAREA} rows={rows} placeholder={placeholder} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
  </label>
);

/** Achados: cada um com o que foi encontrado, o impacto, a recomendação, quem decide, o quanto está provado e as evidências. */
export const SpikeFindings: React.FC<{ doc: SpikeDocument; steps: SpikeStepSummary[]; change: (patch: SpikeDocumentInput) => void }> = ({ doc, steps, change }) => {
  const set = (findings: SpikeFinding[]) => change({ findings });
  const update = (id: string, patch: Partial<SpikeFinding>) => set(doc.findings.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  const available = steps.filter((s) => s.ref);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <p className="text-[13px] text-muted-foreground flex-1">Uma recomendação por achado. Achado comprovado precisa de pelo menos uma evidência ligada.</p>
        <button type="button" className={BTN_SM} onClick={() => set([...doc.findings, { id: newId(), title: '', found: '', proof: 'unverified', stepIds: [] }])}>
          <Plus className="w-3.5 h-3.5" /> Achado
        </button>
      </div>
      {doc.findings.map((f, i) => {
        const missingProof = f.proof === 'proven' && !f.stepIds.some((id) => available.some((s) => s.id === id));
        return (
          <section key={f.id} className="border border-border rounded-[12px] bg-background/60 p-3 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-muted-foreground">4.{i + 1}</span>
              <input className={`${INPUT} flex-1 min-w-[220px] font-semibold`} aria-label={`Título do achado ${i + 1}`} placeholder="Campo ausente na resposta da API" value={f.title} onChange={(e) => update(f.id, { title: e.target.value })} />
              <select className={`${INPUT} !w-auto ${PROOF_STYLE[f.proof]} font-semibold`} aria-label={`Grau de prova do achado ${i + 1}`} value={f.proof} onChange={(e) => update(f.id, { proof: e.target.value as SpikeFinding['proof'] })}>
                {SPIKE_PROOFS.map((p) => (
                  <option key={p} value={p}>{SPIKE_PROOF_LABEL[p]}</option>
                ))}
              </select>
              <button type="button" className={ICON_BTN} aria-label={`Remover o achado ${i + 1}`} title="Remover o achado" onClick={() => set(doc.findings.filter((x) => x.id !== f.id))}>
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid gap-3 xl:grid-cols-2">
              <Field label="O que encontramos" value={f.found} placeholder="O sistema lê o dado do banco, mas ele some ao montar a resposta." onChange={(found) => update(f.id, { found })} />
              <Field label="Recomendação" value={f.recommendation} placeholder="Corrigir a montagem da resposta." onChange={(recommendation) => update(f.id, { recommendation })} />
              <Field label="Impacto para o negócio" value={f.impact} placeholder="Sem isso o PDV não recebe o valor." rows={2} onChange={(impact) => update(f.id, { impact })} />
              <div className="space-y-3">
                <label className="block space-y-1">
                  <span className={LABEL}>Quem decide</span>
                  <input className={INPUT} placeholder="PO, SME, time de integração" value={f.decider ?? ''} onChange={(e) => update(f.id, { decider: e.target.value })} />
                </label>
                {doc.questions.length > 0 && (
                  <label className="block space-y-1">
                    <span className={LABEL}>Responde à dúvida</span>
                    <select className={INPUT} value={f.questionId ?? ''} onChange={(e) => update(f.id, { questionId: e.target.value || undefined })}>
                      <option value="">Nenhuma</option>
                      {doc.questions.map((q, n) => (
                        <option key={q.id} value={q.id}>{`${n + 1}. ${q.text.slice(0, 70)}`}</option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            </div>
            <div className="space-y-1">
              <span className={LABEL}>Evidências que sustentam</span>
              {available.length === 0 && <p className="text-[13px] text-muted-foreground">A sessão ainda não tem passos no documento. Capture as provas em "Abrir sessão".</p>}
              <div className="flex flex-wrap gap-1.5">
                {available.map((s) => {
                  const on = f.stepIds.includes(s.id);
                  return (
                    <button key={s.id} type="button" aria-pressed={on} title={s.title} onClick={() => update(f.id, { stepIds: on ? f.stepIds.filter((id) => id !== s.id) : [...f.stepIds, s.id] })}
                      className={`px-2.5 py-1 rounded-full border text-xs font-medium cursor-pointer max-w-[260px] truncate focus:outline-hidden focus:ring-2 focus:ring-ring ${on ? 'bg-primary text-primary-foreground border-primary' : 'bg-card text-foreground border-border hover:bg-muted'}`}>
                      {s.ref} {s.title || 'Passo sem título'}
                    </button>
                  );
                })}
              </div>
              {missingProof && <p className="text-xs text-danger">Está como comprovado, mas sem evidência ligada. Ligue uma evidência ou escolha outro grau de prova.</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
};
