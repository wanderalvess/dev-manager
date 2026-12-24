import React from 'react';
import { FolderOpen } from 'lucide-react';
import type { AutomationStep } from '../../../../shared/types';
import type { StepRuntimeTarget } from '../../utils/environmentPageUtils';
import { serviceStateLabel } from '../../utils/environmentStepDisplay';

interface StepDetailsProps {
  step: AutomationStep;
  runtime: StepRuntimeTarget;
}

const TARGET = 'text-foreground font-semibold bg-muted/50 px-1.5 py-0.5 rounded';
const STATE = 'text-2xs px-1.5 py-0.5 rounded font-sans font-bold';

function processStateLabel(process: StepRuntimeTarget['process']): string {
  if (!process) return 'Estado desconhecido';
  if (!process.isRunning) return 'Não está rodando';
  return process.pid ? `Rodando (PID ${process.pid})` : 'Rodando';
}

/** O alvo da etapa e o estado dele: comando, serviço, processo, porta ou endereço. */
export const StepDetails: React.FC<StepDetailsProps> = ({ step, runtime }) => {
  const { effectiveKarafPort, serviceTargetName, service, processTargetName, process } = runtime;

  return (
    <div className="mt-1 space-y-0.5 text-2xs font-mono text-muted-foreground truncate">
      {step.type === 'command' && (
        <>
          {step.cwd && (
            <p className="truncate text-muted-foreground/80 flex items-center gap-1">
              <FolderOpen className="w-3 h-3 text-muted-foreground shrink-0" />
              <span className="truncate">{step.cwd}</span>
            </p>
          )}
          {step.command && <p className="truncate text-foreground/80 bg-muted/40 px-1.5 py-0.5 rounded">$ {step.command}</p>}
        </>
      )}

      {(step.type === 'service-start' || step.type === 'service-stop') && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className={TARGET}>{serviceTargetName}</span>
          <span className={`${STATE} ${service?.state === 'RUNNING' ? 'bg-success/10 text-success' : 'bg-muted text-muted-foreground'}`}>
            {serviceStateLabel(service)}
          </span>
        </div>
      )}

      {step.type === 'kill-process' && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className={TARGET}>{processTargetName}</span>
          <span className={`${STATE} ${process?.isRunning ? 'bg-warning/10 text-warning' : 'bg-muted text-muted-foreground'}`}>
            {processStateLabel(process)}
          </span>
        </div>
      )}

      {step.type === 'kill-port' && step.port && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className={TARGET}>:{step.port}</span>
          {runtime.isPortActive && <span className={`${STATE} bg-warning/10 text-warning`}>Em uso</span>}
        </div>
      )}

      {step.type === 'karaf' && (
        <p>
          Conecte o IntelliJ (Remote JVM Debug) na porta <span className="text-primary font-bold">{effectiveKarafPort}</span>
        </p>
      )}

      {step.type === 'browser' && step.browserUrl && <p className="truncate text-primary">{step.browserUrl}</p>}
    </div>
  );
};
