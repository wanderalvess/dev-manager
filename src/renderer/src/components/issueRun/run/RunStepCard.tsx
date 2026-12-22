import React from 'react';
import { Bug } from 'lucide-react';
import { RESULT_LABEL, type EvidenceResult, type EvidenceStep } from '../../../../../shared/evidenceTypes';
import type { EvidenceStepPatch } from '../../../../../preload/evidenceApi';
import { PrintDropSlot, StepPrint } from './StepPrint';

// field-sizing-content: o campo cresce com o texto, sem cortar o resultado esperado numa rolagem de duas linhas.
const FIELD = 'w-full min-h-12 field-sizing-content resize-none rounded-[8px] border border-transparent bg-transparent px-1.5 py-1 -mx-1.5 text-sm text-foreground placeholder:text-muted-foreground hover:border-border focus:border-input focus:bg-card focus:outline-hidden focus:ring-2 focus:ring-ring';
const LABEL = 'text-xs text-muted-foreground';
const OPTIONS: EvidenceResult[] = ['passed', 'failed', 'blocked'];
const CHIP_ON: Record<EvidenceResult, string> = { pending: '', passed: 'bg-success/15 text-success', failed: 'bg-danger/15 text-danger', blocked: 'bg-warning/15 text-warning' };

const Field: React.FC<{ label: string; mono?: boolean; value: string; placeholder: string; onSave: (text: string) => void }> = ({ label, mono, value, placeholder, onSave }) => (
  <label className="block min-w-0">
    <span className={LABEL}>{label}</span>
    <textarea
      className={`${FIELD} ${mono ? 'font-mono text-[13px]' : ''}`}
      rows={2}
      defaultValue={value}
      placeholder={placeholder}
      onBlur={(e) => e.target.value !== value && onSave(e.target.value)}
    />
  </label>
);

export interface RunStepCardProps {
  step: EvidenceStep;
  index: number;
  sessionId: string;
  selected: boolean;
  onSelect: () => void;
  onUpdate: (patch: EvidenceStepPatch) => void;
  onPickImage: (file: Blob) => void;
  onRemoveImage: () => void;
  onOpenBug: () => void;
  getImage: (name: string) => Promise<string | null>;
  saveImage: (name: string, dataUrl: string) => Promise<boolean>;
}

/** Um passo do caso: o que fazer, dados, esperado/obtido, resultado, print e bug. Os textos salvam ao sair do campo. */
export const RunStepCard: React.FC<RunStepCardProps> = ({ step, index, sessionId, selected, onSelect, onUpdate, onPickImage, onRemoveImage, onOpenBug, getImage, saveImage }) => {
  const label = `passo ${index + 1}`;
  return (
    <li
      className={`rounded-[14px] border bg-card p-4 space-y-3 transition-shadow ${selected ? 'border-primary ring-2 ring-primary/25 shadow-xs' : 'border-border'}`}
      onClickCapture={onSelect}
      onFocusCapture={onSelect}
    >
      <div className="flex items-start gap-3">
        <span className="shrink-0 w-7 h-7 rounded-full bg-muted text-xs font-semibold text-foreground flex items-center justify-center">{index + 1}</span>
        <p className="flex-1 min-w-0 pt-0.5 text-[15px] font-semibold text-foreground">{step.title}</p>
        {step.bugKey ? (
          <span className="shrink-0 inline-flex items-center gap-1.5 h-9 px-3 rounded-[10px] border border-danger/40 bg-danger/10 text-xs text-danger">
            <Bug className="w-3.5 h-3.5" /> Bug <span className="font-mono">{step.bugKey}</span>
          </span>
        ) : (
          step.result === 'failed' && (
            <button type="button" className="shrink-0 h-9 px-3 rounded-[10px] border border-border bg-card hover:bg-muted text-sm font-medium text-foreground flex items-center gap-1.5 cursor-pointer" onClick={onOpenBug}>
              <Bug className="w-4 h-4" /> Abrir bug
            </button>
          )
        )}
        <div role="radiogroup" aria-label={`Resultado do ${label}`} className="shrink-0 inline-flex rounded-[10px] border border-border overflow-hidden">
          {OPTIONS.map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={step.result === r}
              title={step.result === r ? 'Clique de novo para voltar a pendente' : undefined}
              className={`h-9 px-3.5 text-sm border-l border-border first:border-l-0 cursor-pointer transition-colors ${step.result === r ? `${CHIP_ON[r]} font-medium` : 'text-muted-foreground hover:bg-muted'}`}
              onClick={() => onUpdate({ result: step.result === r ? 'pending' : r })}
            >
              {RESULT_LABEL[r]}
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-start gap-4 pl-10">
        <div className="flex-1 min-w-0 grid gap-x-4 gap-y-2 sm:grid-cols-3">
          <Field label="Dados de teste" mono value={step.testData ?? ''} placeholder="Cliente, pedido, parâmetros" onSave={(testData) => onUpdate({ testData })} />
          <Field label="Resultado esperado" value={step.expected ?? ''} placeholder="O que deveria acontecer" onSave={(expected) => onUpdate({ expected })} />
          <Field label="Obtido" value={step.actual ?? ''} placeholder={step.result === 'blocked' ? 'Por que ficou bloqueado?' : 'Ainda não preenchido'} onSave={(actual) => onUpdate({ actual })} />
        </div>
        {step.screenshot ? (
          <StepPrint sessionId={sessionId} name={step.screenshot} label={label} getImage={getImage} saveImage={saveImage} onRemove={onRemoveImage} />
        ) : (
          <PrintDropSlot label={label} selected={selected} onFile={onPickImage} />
        )}
      </div>
    </li>
  );
};
