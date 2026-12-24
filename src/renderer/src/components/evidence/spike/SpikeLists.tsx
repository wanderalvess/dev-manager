import { Plus, Trash2 } from 'lucide-react';
import React from 'react';
import {
  SPIKE_ANSWER_STATUSES,
  SPIKE_ANSWER_STATUS_LABEL,
  type SpikeDecision,
  type SpikeDocument,
  type SpikeDocumentInput,
  type SpikeNextStep,
  type SpikeQuestion,
  type SpikeRisk
} from '../../../../../shared/spikeDocument';
import { BTN_SM, ICON_BTN, INPUT, LABEL, TEXTAREA, newId } from './spikeUi';

type Change = (patch: SpikeDocumentInput) => void;

const patchAt = <T extends { id: string }>(items: T[], id: string, patch: Partial<T>): T[] => items.map((item) => (item.id === id ? { ...item, ...patch } : item));
const Remove: React.FC<{ label: string; onClick: () => void }> = ({ label, onClick }) => (
  <button type="button" className={ICON_BTN} aria-label={label} title={label} onClick={onClick}>
    <Trash2 className="w-3.5 h-3.5" />
  </button>
);
const Add: React.FC<{ label: string; onClick: () => void }> = ({ label, onClick }) => (
  <button type="button" className={BTN_SM} onClick={onClick}>
    <Plus className="w-3.5 h-3.5" /> {label}
  </button>
);

/** Dúvidas que a issue pediu para responder. Opcional: sem nenhuma, o bloco não aparece no documento. */
export const QuestionsEditor: React.FC<{ doc: SpikeDocument; change: Change }> = ({ doc, change }) => {
  const set = (questions: SpikeQuestion[]) => change({ questions });
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <span className={LABEL}>Dúvidas da issue (opcional)</span>
        <div className="flex-1" />
        <Add label="Dúvida" onClick={() => set([...doc.questions, { id: newId(), text: '' }])} />
      </div>
      {doc.questions.length === 0 && <p className="text-[13px] text-muted-foreground">Se a issue listou pontos a validar, cadastre um por linha. Cada um aparece no resumo com a situação e a resposta curta.</p>}
      {doc.questions.map((q, i) => (
        <div key={q.id} className="grid gap-2 xl:grid-cols-[24px_1fr_170px_1fr_32px] items-start">
          <span className="text-sm text-muted-foreground pt-2">{i + 1}</span>
          <textarea className={TEXTAREA} rows={3} aria-label={`Dúvida ${i + 1}`} placeholder="O cancelamento e a baixa acontecem juntos?" value={q.text} onChange={(e) => set(patchAt(doc.questions, q.id, { text: e.target.value }))} />
          <select className={INPUT} aria-label={`Situação da dúvida ${i + 1}`} value={q.status ?? ''} onChange={(e) => set(patchAt(doc.questions, q.id, { status: (e.target.value || undefined) as SpikeQuestion['status'] }))}>
            <option value="">Situação…</option>
            {SPIKE_ANSWER_STATUSES.map((s) => (
              <option key={s} value={s}>{SPIKE_ANSWER_STATUS_LABEL[s]}</option>
            ))}
          </select>
          <textarea className={TEXTAREA} rows={3} aria-label={`Resposta curta da dúvida ${i + 1}`} placeholder="Resposta em uma ou duas frases" value={q.answer ?? ''} onChange={(e) => set(patchAt(doc.questions, q.id, { answer: e.target.value }))} />
          <Remove label={`Remover a dúvida ${i + 1}`} onClick={() => set(doc.questions.filter((x) => x.id !== q.id))} />
        </div>
      ))}
    </div>
  );
};

export const DecisionsEditor: React.FC<{ doc: SpikeDocument; change: Change }> = ({ doc, change }) => {
  const set = (decisions: SpikeDecision[]) => change({ decisions });
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <span className={LABEL}>O que precisa de decisão</span>
        <div className="flex-1" />
        <Add label="Decisão" onClick={() => set([...doc.decisions, { id: newId(), who: '', text: '' }])} />
      </div>
      {doc.decisions.length === 0 && <p className="text-[13px] text-muted-foreground">Liste o que o PO ou o SME precisa decidir para o trabalho seguir.</p>}
      {doc.decisions.map((d, i) => (
        <div key={d.id} className="grid gap-2 xl:grid-cols-[150px_1fr_32px] items-start">
          <input className={INPUT} aria-label={`Quem decide o item ${i + 1}`} placeholder="PO, SME…" value={d.who} onChange={(e) => set(patchAt(doc.decisions, d.id, { who: e.target.value }))} />
          <textarea className={TEXTAREA} rows={2} aria-label={`Decisão ${i + 1}`} placeholder="Incluir os campos no roadmap ou escolher alternativa" value={d.text} onChange={(e) => set(patchAt(doc.decisions, d.id, { text: e.target.value }))} />
          <Remove label={`Remover a decisão ${i + 1}`} onClick={() => set(doc.decisions.filter((x) => x.id !== d.id))} />
        </div>
      ))}
    </div>
  );
};

export const RisksEditor: React.FC<{ doc: SpikeDocument; change: Change }> = ({ doc, change }) => {
  const set = (risks: SpikeRisk[]) => change({ risks });
  return (
    <div className="space-y-2">
      <div className="flex justify-end">
        <Add label="Risco" onClick={() => set([...doc.risks, { id: newId(), risk: '' }])} />
      </div>
      {doc.risks.length === 0 && <p className="text-[13px] text-muted-foreground">Seção opcional. Cada risco leva o efeito para o negócio e o que reduz.</p>}
      {doc.risks.map((r, i) => (
        <div key={r.id} className="grid gap-2 xl:grid-cols-[1fr_1fr_1fr_32px] items-start">
          <textarea className={TEXTAREA} rows={2} aria-label={`Risco ${i + 1}`} placeholder="Risco" value={r.risk} onChange={(e) => set(patchAt(doc.risks, r.id, { risk: e.target.value }))} />
          <textarea className={TEXTAREA} rows={2} aria-label={`Efeito do risco ${i + 1}`} placeholder="Efeito" value={r.effect ?? ''} onChange={(e) => set(patchAt(doc.risks, r.id, { effect: e.target.value }))} />
          <textarea className={TEXTAREA} rows={2} aria-label={`O que reduz o risco ${i + 1}`} placeholder="O que reduz" value={r.mitigation ?? ''} onChange={(e) => set(patchAt(doc.risks, r.id, { mitigation: e.target.value }))} />
          <Remove label={`Remover o risco ${i + 1}`} onClick={() => set(doc.risks.filter((x) => x.id !== r.id))} />
        </div>
      ))}
    </div>
  );
};

export const NextStepsEditor: React.FC<{ doc: SpikeDocument; change: Change }> = ({ doc, change }) => {
  const set = (nextSteps: SpikeNextStep[]) => change({ nextSteps });
  return (
    <div className="space-y-2">
      <div className="flex justify-end">
        <Add label="Próximo passo" onClick={() => set([...doc.nextSteps, { id: newId(), text: '', kind: 'conclude' }])} />
      </div>
      {doc.nextSteps.length === 0 && <p className="text-[13px] text-muted-foreground">Separe o que conclui o Spike do que deve virar issue própria.</p>}
      {doc.nextSteps.map((n, i) => (
        <div key={n.id} className="grid gap-2 xl:grid-cols-[190px_1fr_32px] items-start">
          <select className={INPUT} aria-label={`Tipo do próximo passo ${i + 1}`} value={n.kind} onChange={(e) => set(patchAt(doc.nextSteps, n.id, { kind: e.target.value as SpikeNextStep['kind'] }))}>
            <option value="conclude">Conclui o Spike</option>
            <option value="issue">Vira issue</option>
          </select>
          <textarea className={TEXTAREA} rows={2} aria-label={`Próximo passo ${i + 1}`} placeholder="Repetir o envio com o consumidor da fila ativo" value={n.text} onChange={(e) => set(patchAt(doc.nextSteps, n.id, { text: e.target.value }))} />
          <Remove label={`Remover o próximo passo ${i + 1}`} onClick={() => set(doc.nextSteps.filter((x) => x.id !== n.id))} />
        </div>
      ))}
    </div>
  );
};
