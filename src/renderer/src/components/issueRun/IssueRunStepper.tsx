import React from 'react';
import { AlertTriangle, Check } from 'lucide-react';
import { ISSUE_RUN_STAGES, ISSUE_RUN_STAGE_LABEL } from '../../../../shared/issueRun';
import type { IssueRun } from '../../../../shared/issueRun';
import { runIncomplete, stageSubtitle, stepState } from '../../utils/issueRunView';

/** Trilha das 5 etapas: feita (check), feita com pendência (alerta), atual (número destacado) e pendente. Só informa; a navegação é pelo rodapé. */
export const IssueRunStepper: React.FC<{ run: IssueRun }> = ({ run }) => (
  <nav aria-label="Etapas" className="shrink-0 mx-8 mb-4 px-5 py-3.5 rounded-2xl border border-border bg-card">
    <ol className="flex items-center gap-3">
      {ISSUE_RUN_STAGES.map((stage, index) => {
        const state = stepState(run.stage, stage);
        const incomplete = stage === 'run' && runIncomplete(run);
        const subtitle = stageSubtitle(run, stage);
        return (
          <li key={stage} className={`flex items-center gap-3 ${index < ISSUE_RUN_STAGES.length - 1 ? 'flex-1' : ''}`} aria-current={state === 'current' ? 'step' : undefined}>
            <span
              className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-xs font-semibold ${
                state === 'current' ? 'bg-primary text-primary-foreground' : incomplete ? 'bg-warning/15 text-warning' : state === 'done' ? 'bg-success/15 text-success' : 'bg-muted text-muted-foreground'
              }`}
            >
              {incomplete ? <AlertTriangle className="w-4 h-4" aria-label="Com pendências" /> : state === 'done' ? <Check className="w-4 h-4" aria-hidden /> : index + 1}
            </span>
            <span className="min-w-0">
              <span className={`block text-sm font-semibold leading-tight ${state === 'pending' ? 'text-muted-foreground' : 'text-foreground'}`}>
                {ISSUE_RUN_STAGE_LABEL[stage]}
              </span>
              {subtitle && <span className="block font-mono text-2xs text-muted-foreground truncate max-w-[140px]">{subtitle}</span>}
            </span>
            {index < ISSUE_RUN_STAGES.length - 1 && <span className={`flex-1 h-px ${state === 'done' ? 'bg-success/50' : 'bg-border'}`} aria-hidden />}
          </li>
        );
      })}
    </ol>
  </nav>
);
