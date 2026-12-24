import React from 'react';
import { ListOrdered, RotateCw } from 'lucide-react';
import type { DeployProfile, DeployStep } from '../../../../shared/types';
import type { DeployCurrentProgress, DeployStepStatus } from '../../hooks/deploy/useDeployProgress';
import { countEnabledSteps, describeDeployProgress } from '../../utils/deployProfileUtils';
import { DeployStepItem } from './DeployStepItem';

interface DeployStepsPanelProps {
  activeProfile: DeployProfile | null;
  isDeploying: boolean;
  runningStepId: string | null;
  isDiagRunning: string | null;
  currentProgress: DeployCurrentProgress | null;
  stepStatuses: Record<string, DeployStepStatus>;
  stepExecutionTimes: Record<string, number>;
  onBuildQueue: () => void;
  onRunStep: (step: DeployStep) => void;
  onCancelStep: (step: DeployStep) => void;
  onToggleStep: (stepId: string) => void;
  onToggleAllSteps: (enableAll: boolean) => void;
  onRunFromStep: (index: number) => void;
}

/** Lista de etapas do perfil ativo com barra de progresso da execução geral. */
export const DeployStepsPanel: React.FC<DeployStepsPanelProps> = ({
  activeProfile,
  isDeploying,
  runningStepId,
  isDiagRunning,
  currentProgress,
  stepStatuses,
  stepExecutionTimes,
  onBuildQueue,
  onRunStep,
  onCancelStep,
  onToggleStep,
  onToggleAllSteps,
  onRunFromStep
}) => {
  const { enabledCount, totalCount, allEnabled, isIndeterminate } = countEnabledSteps(activeProfile);
  const progress = currentProgress && describeDeployProgress(currentProgress);
  const isBusy = isDeploying || runningStepId !== null || isDiagRunning !== null;

  return (
    <div className="bg-card rounded-[14px] p-5 space-y-3 border border-border shadow-xs" data-tour="steps-list-panel">
      {activeProfile?.description && <p className="text-xs text-muted-foreground">{activeProfile.description}</p>}
      <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
        {totalCount > 0 ? (
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 font-semibold text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={allEnabled}
                ref={(el) => {
                  if (el) el.indeterminate = isIndeterminate;
                }}
                onChange={(e) => onToggleAllSteps(e.target.checked)}
                disabled={isBusy}
                className="w-4 h-4 rounded border-border text-primary focus:ring-0 cursor-pointer shrink-0 accent-primary disabled:opacity-50"
              />
              Marcar todas
            </label>
            <span className="text-muted-foreground tabular-nums">
              {enabledCount} de {totalCount} marcadas
            </span>
          </div>
        ) : (
          <span className="font-semibold text-foreground">Etapas</span>
        )}

        <button
          type="button"
          onClick={onBuildQueue}
          disabled={!activeProfile || isBusy}
          title="Escolher projetos e gerar as etapas de build na ordem de dependência"
          className="min-h-7 px-1.5 rounded-md text-xs text-primary hover:bg-primary/10 flex items-center gap-1 disabled:opacity-50 cursor-pointer"
        >
          <ListOrdered className="w-3.5 h-3.5" /> Montar fila
        </button>
      </div>

      {progress && (
        <div className="bg-primary/10 rounded-xl p-2.5 space-y-1.5 animate-fade-in">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-foreground flex items-center gap-1.5">
              <RotateCw className="w-3.5 h-3.5 animate-spin text-primary" />
              {progress.label}
            </span>
            <span className="font-mono font-bold text-primary">{progress.percent}%</span>
          </div>
          <div className="w-full bg-muted/60 rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-primary h-full transition-all duration-300 rounded-full"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
        </div>
      )}

      {!activeProfile || activeProfile.steps.length === 0 ? (
        <p className="text-xs text-muted-foreground py-4 text-center">
          Este perfil ainda não tem etapas. Use "Editar perfil" para criar uma a uma ou "Montar fila" para gerar as de build.
        </p>
      ) : (
        <div className="space-y-1.5">
          {activeProfile.steps.map((step, idx) => (
            <DeployStepItem
              key={step.id}
              step={step}
              index={idx}
              totalSteps={totalCount}
              isRunning={runningStepId === step.id}
              isBusy={isBusy}
              isProfileRun={isDeploying}
              status={stepStatuses[step.id]}
              executionTimeMs={stepExecutionTimes[step.id]}
              onRun={onRunStep}
              onCancel={onCancelStep}
              onToggle={onToggleStep}
              onRunFromStep={onRunFromStep}
            />
          ))}
        </div>
      )}
    </div>
  );
};
