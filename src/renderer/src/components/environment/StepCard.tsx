import React from 'react';
import type { AutomationStep } from '../../../../shared/types';
import type { StepAction } from '../../hooks/environment/useEnvironmentStepActions';
import { getLaunchModeLabel, type StepState } from '../../utils/environmentStepDisplay';
import { STEP_TYPE_LABEL } from '../../utils/profileEditorSteps';
import { getStepIcon } from './stepIcon';
import { StepDetails } from './StepDetails';
import { StepActions } from './StepActions';

interface StepCardProps {
  state: StepState;
  index: number;
  loadingAction?: StepAction;
  isRunningProfile: boolean;
  onToggleEnabled: (stepId: string, enabled: boolean) => void;
  onRun: (step: AutomationStep, portInUse?: boolean) => void;
  onStop: (step: AutomationStep, pid?: string) => void;
  onRestart: (step: AutomationStep) => void;
  onToggleService: (step: AutomationStep, shouldStop: boolean) => void;
}

const BADGE = 'text-2xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded border border-border flex items-center gap-1';

const BORDER_CLASS: Record<StepState['status'], string> = {
  current: 'border-primary',
  done: 'border-success/50',
  pending: 'border-border hover:border-input',
  off: 'border-dashed border-border bg-muted/40'
};

/** Cartão de uma etapa do perfil: título, tipo, detalhes contextuais e ações individuais. */
export const StepCard: React.FC<StepCardProps> = ({
  state,
  index,
  loadingAction,
  isRunningProfile,
  onToggleEnabled,
  onRun,
  onStop,
  onRestart,
  onToggleService
}) => {
  const { step, status, runtime } = state;
  const StepIcon = getStepIcon(step.type);
  const isOff = status === 'off';

  return (
    <div className={`p-3.5 bg-card border rounded-[10px] flex items-start justify-between gap-2 transition-colors ${BORDER_CLASS[status]}`}>
      <div className="flex items-start space-x-2.5 min-w-0">
        <input
          type="checkbox"
          checked={!isOff}
          disabled={isRunningProfile}
          onChange={(e) => onToggleEnabled(step.id, e.target.checked)}
          className="mt-1 rounded border-border text-primary h-4 w-4 shrink-0 cursor-pointer"
          aria-label={`Rodar "${step.name}" ao subir o ambiente`}
          title={isOff ? 'Desmarcada: não roda ao subir o ambiente' : 'Roda ao subir o ambiente'}
        />
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="w-5 h-5 flex items-center justify-center rounded-full bg-muted text-2xs font-semibold text-muted-foreground shrink-0">
              {index + 1}
            </span>
            <span className={`text-[13px] font-medium truncate ${isOff ? 'text-muted-foreground line-through' : 'text-foreground'}`}>{step.name}</span>
            <span className={BADGE}>
              <StepIcon className="w-3 h-3" />
              {STEP_TYPE_LABEL[step.type] ?? step.type}
            </span>
            {(step.type === 'karaf' || step.type === 'command') && step.launchMode && (
              <span className={BADGE}>{getLaunchModeLabel(step.type, step.launchMode)}</span>
            )}
          </div>

          <StepDetails step={step} runtime={runtime} />
        </div>
      </div>

      <StepActions
        step={step}
        runtime={runtime}
        loadingAction={loadingAction}
        isRunningProfile={isRunningProfile}
        onRun={onRun}
        onStop={onStop}
        onRestart={onRestart}
        onToggleService={onToggleService}
      />
    </div>
  );
};
