import React, { useId } from 'react';
import type { AutomationStep } from '../../../../shared/types';

interface StepTargetFieldsProps {
  step: AutomationStep;
  onUpdate: (fields: Partial<AutomationStep>) => void;
}

const LABEL = 'block text-xs font-semibold text-muted-foreground mb-1';
const HINT = 'text-2xs text-muted-foreground mt-1';
const INPUT =
  'w-full bg-input/50 border border-border rounded-lg px-3 py-2 text-xs text-foreground focus:outline-hidden focus:ring-1 focus:ring-primary';

/** Campo do alvo de cada tipo: porta a liberar, serviço do Windows, processo ou endereço do navegador. */
export const StepTargetFields: React.FC<StepTargetFieldsProps> = ({ step, onUpdate }) => {
  const id = useId();

  if (step.type === 'kill-port') {
    return (
      <div>
        <label htmlFor={id} className={LABEL}>
          Porta a liberar
        </label>
        <input
          id={id}
          type="number"
          value={step.port || ''}
          onChange={(e) => onUpdate({ port: e.target.value ? parseInt(e.target.value, 10) : undefined })}
          placeholder="Ex: 8080, 3000..."
          className={INPUT}
        />
        <p className={HINT}>Encerra o processo que estiver usando essa porta.</p>
      </div>
    );
  }

  if (step.type === 'service-start' || step.type === 'service-stop') {
    return (
      <div>
        <label htmlFor={id} className={LABEL}>
          Nome do serviço do Windows
        </label>
        <input
          id={id}
          type="text"
          value={step.targetName || ''}
          onChange={(e) => onUpdate({ targetName: e.target.value })}
          placeholder="Ex: CoreService.API, AppServer, Spooler... (se vazio, usa o nome da etapa)"
          className={`${INPUT} font-mono`}
        />
        <p className={HINT}>O nome exato que aparece em services.msc, não o nome de exibição.</p>
      </div>
    );
  }

  if (step.type === 'kill-process') {
    return (
      <div>
        <label htmlFor={id} className={LABEL}>
          Nome do executável (.exe)
        </label>
        <input
          id={id}
          type="text"
          value={step.targetName || ''}
          onChange={(e) => onUpdate({ targetName: e.target.value })}
          placeholder="Ex: pdvsyncclientservicocontrole.exe, node.exe... (se vazio, usa o nome da etapa)"
          className={`${INPUT} font-mono`}
        />
        <p className={HINT}>Encerra à força todos os processos com esse nome.</p>
      </div>
    );
  }

  if (step.type === 'browser') {
    return (
      <div>
        <label htmlFor={id} className={LABEL}>
          Endereço para abrir
        </label>
        <input
          id={id}
          type="text"
          value={step.browserUrl || ''}
          onChange={(e) => onUpdate({ browserUrl: e.target.value })}
          placeholder="Ex: http://localhost:3000 ou http://localhost:8889/web"
          className={INPUT}
        />
      </div>
    );
  }

  return null;
};
