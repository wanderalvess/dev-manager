import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { countActiveSteps, formatActiveSteps, runBlockedReason, type StepState } from '../../utils/environmentStepDisplay';
import { STEP_TYPE_LABEL } from '../../utils/profileEditorSteps';

interface ProfileStepperProps {
  states: StepState[];
}

const DOT_CLASS: Record<StepState['status'], string> = {
  current: 'bg-card text-primary border-primary animate-pulse',
  done: 'bg-success text-card border-success',
  pending: 'bg-muted text-muted-foreground border-border',
  off: 'bg-transparent text-muted-foreground border-dashed border-border'
};

const LABEL_CLASS: Record<StepState['status'], string> = {
  current: 'text-primary font-semibold',
  done: 'text-foreground',
  pending: 'text-muted-foreground',
  off: 'text-muted-foreground line-through'
};

const STATUS_TEXT: Record<StepState['status'], string> = {
  current: 'rodando agora',
  done: 'pronta',
  pending: 'pendente',
  off: 'desmarcada, não roda com o ambiente'
};

/** Trilha das etapas na ordem em que rodam; o detalhe de cada uma fica nos cartões. */
export const ProfileStepper: React.FC<ProfileStepperProps> = ({ states }) => {
  const steps = states.map((s) => s.step);

  // Sem etapa ativa não há ordem a mostrar: a trilha só repetiria os cartões.
  if (countActiveSteps(steps) === 0) {
    return (
      <p
        className="shrink-0 bg-card border border-border rounded-[14px] px-4 py-3 shadow-xs text-xs text-warning font-medium"
        data-tour="profile-stepper"
      >
        {runBlockedReason(steps)}
      </p>
    );
  }

  return (
    <div className="shrink-0 bg-card border border-border rounded-[14px] px-4 py-3 shadow-xs" data-tour="profile-stepper">
      <p className="text-xs mb-2.5 text-muted-foreground">{formatActiveSteps(steps)}</p>

      <ol className="flex flex-wrap items-center gap-x-1 gap-y-2">
        {states.map(({ step, status }, index) => (
          <React.Fragment key={step.id}>
            {index > 0 && (
              <li
                aria-hidden="true"
                className={`h-[2px] flex-1 min-w-4 rounded-full ${status === 'done' || status === 'current' ? 'bg-success/50' : 'bg-border'}`}
              />
            )}
            <li
              className="flex items-center gap-1.5 shrink-0"
              title={`${step.name} · ${STEP_TYPE_LABEL[step.type] ?? step.type} · ${STATUS_TEXT[status]}`}
            >
              <span className={`w-6 h-6 rounded-full border-2 flex items-center justify-center font-semibold text-2xs transition-all ${DOT_CLASS[status]}`}>
                {status === 'done' ? <CheckCircle2 className="w-3.5 h-3.5 stroke-3" /> : index + 1}
              </span>
              <span className={`text-xs truncate max-w-[180px] ${LABEL_CLASS[status]}`}>{step.name}</span>
              <span className="sr-only">{STATUS_TEXT[status]}</span>
            </li>
          </React.Fragment>
        ))}
      </ol>
    </div>
  );
};
