import React from 'react';
import { Edit3, Layers } from 'lucide-react';
import type { AutomationStep } from '../../../../shared/types';
import type { StepAction } from '../../hooks/environment/useEnvironmentStepActions';
import { formatActiveSteps, type StepState } from '../../utils/environmentStepDisplay';
import { EmptyState, UI_BUTTON_CLASS } from '../ui/LoadState';
import { StepCard } from './StepCard';

interface StepCardsPanelProps {
  states: StepState[];
  stepActionLoading: Record<string, StepAction>;
  isRunningProfile: boolean;
  onEditSteps: () => void;
  onToggleEnabled: (stepId: string, enabled: boolean) => void;
  onRun: (step: AutomationStep, portInUse?: boolean) => void;
  onStop: (step: AutomationStep, pid?: string) => void;
  onRestart: (step: AutomationStep) => void;
  onToggleService: (step: AutomationStep, shouldStop: boolean) => void;
}

/** Painel com um cartão por etapa do perfil ativo. */
export const StepCardsPanel: React.FC<StepCardsPanelProps> = ({
  states,
  stepActionLoading,
  isRunningProfile,
  onEditSteps,
  onToggleEnabled,
  onRun,
  onStop,
  onRestart,
  onToggleService
}) => {
  const editButton = (
    <button type="button" onClick={onEditSteps} disabled={isRunningProfile} className={UI_BUTTON_CLASS}>
      <Edit3 className="w-3.5 h-3.5" /> Editar etapas
    </button>
  );

  return (
    <div className="bg-card border border-border rounded-[14px] shadow-xs p-5 flex flex-col gap-3" data-tour="step-cards-panel">
      {states.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="Nenhuma etapa neste perfil"
          description="Cada etapa roda um comando, sobe um serviço, libera uma porta ou abre um programa, na ordem que você definir."
          action={editButton}
        />
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-foreground">
              Etapas <span className="text-xs text-muted-foreground font-normal">{formatActiveSteps(states.map((s) => s.step))}</span>
            </h2>
            {editButton}
          </div>

          <div className="space-y-2.5">
            {states.map((state, idx) => (
              <StepCard
                key={state.step.id}
                state={state}
                index={idx}
                loadingAction={stepActionLoading[state.step.id]}
                isRunningProfile={isRunningProfile}
                onToggleEnabled={onToggleEnabled}
                onRun={onRun}
                onStop={onStop}
                onRestart={onRestart}
                onToggleService={onToggleService}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
};
