import React from 'react';
import type { EvidenceSession } from '../../../../../shared/evidenceTypes';
import type { IssueRunCase } from '../../../../../shared/issueRun';
import type { EvidenceStepPatch } from '../../../../../preload/evidenceApi';
import { stepsRangeText } from '../../../utils/issueRunRun';
import { RunStepCard } from './RunStepCard';

export interface RunCasePanelProps {
  runCase: IssueRunCase;
  session: EvidenceSession;
  selectedStepId: string | undefined;
  onSelectStep: (stepId: string) => void;
  onUpdate: (stepId: string, patch: EvidenceStepPatch) => void;
  onPickImage: (stepId: string, file: Blob) => void;
  onRemoveImage: (stepId: string) => void;
  onOpenBug: (stepId: string) => void;
  getImage: (name: string) => Promise<string | null>;
  saveImage: (name: string, dataUrl: string) => Promise<boolean>;
}

/** Lado direito: título e contexto do caso e a lista de passos para executar. */
export const RunCasePanel: React.FC<RunCasePanelProps> = ({ runCase, session, selectedStepId, onSelectStep, onUpdate, onPickImage, onRemoveImage, onOpenBug, getImage, saveImage }) => (
  <section className="flex-1 min-w-0 min-h-0 overflow-y-auto pr-1" aria-label={`Execução do caso ${runCase.key}`}>
    <header className="mb-3 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <h2 className="text-lg font-semibold text-foreground">
          <span className="font-mono text-primary text-[15px] mr-2">{runCase.key}</span>
          {runCase.name}
        </h2>
        {session.precondition && <p className="mt-0.5 text-sm text-muted-foreground">Pré-condição: {session.precondition}</p>}
        {session.objective && <p className="mt-0.5 text-sm text-muted-foreground">Objetivo: {session.objective}</p>}
      </div>
      <span className="shrink-0 text-sm text-muted-foreground">{stepsRangeText(session.steps.length)}</span>
    </header>
    {session.steps.length === 0 ? (
      <p className="rounded-[14px] border border-dashed border-border p-6 text-sm text-muted-foreground">Este caso não tem passos no Zephyr. Cadastre os passos lá e volte à etapa Casos para buscá-los de novo.</p>
    ) : (
      <ol className="space-y-3 pb-2">
        {session.steps.map((step, i) => (
          <RunStepCard
            key={step.id}
            step={step}
            index={i}
            sessionId={session.id}
            selected={step.id === selectedStepId}
            onSelect={() => step.id !== selectedStepId && onSelectStep(step.id)}
            onUpdate={(patch) => onUpdate(step.id, patch)}
            onPickImage={(file) => onPickImage(step.id, file)}
            onRemoveImage={() => onRemoveImage(step.id)}
            onOpenBug={() => onOpenBug(step.id)}
            getImage={getImage}
            saveImage={saveImage}
          />
        ))}
      </ol>
    )}
  </section>
);
