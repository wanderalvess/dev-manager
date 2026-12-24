import React from 'react';
import { Loader2, Play, Square, RefreshCw } from 'lucide-react';
import type { AutomationStep } from '../../../../shared/types';
import type { StepAction } from '../../hooks/environment/useEnvironmentStepActions';
import type { StepRuntimeTarget } from '../../utils/environmentPageUtils';
import { getStepActions } from '../../utils/environmentStepDisplay';

interface StepActionsProps {
  step: AutomationStep;
  runtime: StepRuntimeTarget;
  loadingAction?: StepAction;
  isRunningProfile: boolean;
  onRun: (step: AutomationStep, portInUse?: boolean) => void;
  onStop: (step: AutomationStep, pid?: string) => void;
  onRestart: (step: AutomationStep) => void;
  onToggleService: (step: AutomationStep, shouldStop: boolean) => void;
}

const BTN = 'h-7 px-2 rounded-lg text-2xs font-bold flex items-center gap-1 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
const STOP_CLASS = `${BTN} bg-danger/10 hover:bg-danger/20 text-danger`;
const START_CLASS = `${BTN} bg-success/10 hover:bg-success/20 text-success`;

const portText = (isKaraf: boolean, isActive: boolean) => {
  if (isKaraf) return isActive ? 'Debug no ar' : 'Debug parado';
  return isActive ? 'No ar' : 'Parado';
};

/** Estado da porta e os botões que fazem efeito no tipo da etapa (`getStepActions`). */
export const StepActions: React.FC<StepActionsProps> = ({
  step,
  runtime,
  loadingAction,
  isRunningProfile,
  onRun,
  onStop,
  onRestart,
  onToggleService
}) => {
  const { targetPort, isPortActive, service } = runtime;
  const actions = getStepActions(step);
  const disabled = Boolean(loadingAction) || isRunningProfile;
  // Sem leitura do serviço, vale o que a etapa pede: não dá para afirmar que está parado
  const shouldStopService = service && service.state !== 'UNKNOWN' ? service.state === 'RUNNING' : step.type === 'service-stop';
  const icon = (action: StepAction, idle: React.ReactNode) => (loadingAction === action ? <Loader2 className="w-3 h-3 animate-spin" /> : idle);

  return (
    <div className="flex flex-col items-end gap-1.5 shrink-0">
      {(step.type === 'command' || step.type === 'karaf') && targetPort ? (
        <span
          className={`text-2xs font-mono font-bold px-2 py-0.5 rounded flex items-center gap-1 ${
            isPortActive ? 'bg-success/10 text-success' : 'bg-muted/40 text-muted-foreground border border-border/60'
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${isPortActive ? 'bg-success animate-pulse' : 'bg-muted-foreground/40'}`} />:{targetPort}{' '}
          {portText(step.type === 'karaf', isPortActive)}
        </span>
      ) : null}

      <div className="flex items-center gap-1">
        {actions.service && (
          <button
            type="button"
            onClick={() => onToggleService(step, shouldStopService)}
            disabled={disabled || service?.state === 'NOT_INSTALLED'}
            className={shouldStopService ? STOP_CLASS : START_CLASS}
          >
            {shouldStopService ? icon('stop', <Square className="w-3 h-3" />) : icon('run', <Play className="w-3 h-3 fill-current" />)}
            {shouldStopService ? 'Parar' : 'Iniciar'}
          </button>
        )}
        {actions.run && (
          <button type="button" onClick={() => onRun(step, isPortActive)} disabled={disabled} className={START_CLASS}>
            {icon('run', <Play className="w-3 h-3 fill-current" />)}
            {actions.run}
          </button>
        )}
        {actions.stop && (
          <button type="button" onClick={() => onStop(step, runtime.process?.pid)} disabled={disabled} className={STOP_CLASS}>
            {icon('stop', <Square className="w-3 h-3" />)}
            {actions.stop}
          </button>
        )}
        {actions.restart && (
          <button
            type="button"
            onClick={() => onRestart(step)}
            disabled={disabled}
            className={`${BTN} bg-warning/10 hover:bg-warning/20 text-warning`}
            title="Reiniciar"
            aria-label={`Reiniciar ${step.name}`}
          >
            <RefreshCw className={`w-3 h-3 ${loadingAction === 'restart' ? 'animate-spin' : ''}`} />
          </button>
        )}
      </div>
    </div>
  );
};
