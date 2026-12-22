import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { emptyStep, type ZephyrCaseDraft, type ZephyrStepDraft } from '../../../../shared/zephyrCases';
import { CARD, INPUT, LABEL, TEXTAREA } from './styles';

const LINK = 'text-xs font-medium text-muted-foreground hover:text-foreground flex items-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

const STEP_GRID = 'grid grid-cols-[1.5rem_1fr_1fr_1fr_1.5rem] gap-2';

interface Props {
  index: number;
  draft: ZephyrCaseDraft;
  error?: string;
  disabled: boolean;
  onChange: (next: ZephyrCaseDraft) => void;
  onRemove: () => void;
}

export const ZephyrCaseEditor: React.FC<Props> = ({ index, draft, error, disabled, onChange, onRemove }) => {
  const setStep = (i: number, patch: Partial<ZephyrStepDraft>) => onChange({ ...draft, steps: draft.steps.map((s, n) => (n === i ? { ...s, ...patch } : s)) });
  return (
    <fieldset disabled={disabled} className={CARD} aria-label={`Caso ${index + 1}`}>
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold text-foreground">Caso {index + 1}</div>
        <button type="button" className={LINK} onClick={onRemove}><Trash2 className="w-3.5 h-3.5" /> Remover caso</button>
      </div>
      {error && <p className="text-sm text-danger" role="alert">{error}</p>}
      <label className="block space-y-1">
        <span className={LABEL}>Nome</span>
        <input className={INPUT} maxLength={255} value={draft.name} onChange={(e) => onChange({ ...draft, name: e.target.value })} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1">
          <span className={LABEL}>Objetivo</span>
          <textarea className={TEXTAREA} rows={2} value={draft.objective} onChange={(e) => onChange({ ...draft, objective: e.target.value })} />
        </label>
        <label className="block space-y-1">
          <span className={LABEL}>Pré-condição</span>
          <textarea className={TEXTAREA} rows={2} value={draft.precondition} onChange={(e) => onChange({ ...draft, precondition: e.target.value })} />
        </label>
      </div>
      <div className="space-y-2">
        <div className={`${STEP_GRID} ${LABEL}`} aria-hidden>
          <span />
          <span>Ação</span>
          <span>Dados de teste (opcional)</span>
          <span>Resultado esperado</span>
          <span />
        </div>
        {draft.steps.map((s, i) => (
          <div key={i} className={`${STEP_GRID} items-start`}>
            <span className="pt-2 text-xs text-muted-foreground tabular-nums">{i + 1}</span>
            <textarea className={TEXTAREA} rows={2} aria-label={`Passo ${i + 1}: ação`} value={s.description} onChange={(e) => setStep(i, { description: e.target.value })} />
            <textarea className={TEXTAREA} rows={2} aria-label={`Passo ${i + 1}: dados de teste`} value={s.testData} onChange={(e) => setStep(i, { testData: e.target.value })} />
            <textarea className={TEXTAREA} rows={2} aria-label={`Passo ${i + 1}: resultado esperado`} value={s.expectedResult} onChange={(e) => setStep(i, { expectedResult: e.target.value })} />
            <button type="button" className={`${LINK} pt-2.5`} aria-label={`Remover passo ${i + 1}`} disabled={draft.steps.length === 1} onClick={() => onChange({ ...draft, steps: draft.steps.filter((_, n) => n !== i) })}>
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
        <button type="button" className={LINK} onClick={() => onChange({ ...draft, steps: [...draft.steps, emptyStep()] })}><Plus className="w-3.5 h-3.5" /> Adicionar passo</button>
      </div>
    </fieldset>
  );
};
