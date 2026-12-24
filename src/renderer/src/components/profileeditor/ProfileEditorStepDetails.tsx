import React, { useId } from 'react';
import { Layers } from 'lucide-react';
import type { AutomationStep, DatabaseConnectionConfig } from '../../../../shared/types';
import { STEP_TYPE_LABEL } from '../../utils/profileEditorSteps';
import { EmptyState } from '../ui/LoadState';
import { STEP_TYPE_OPTIONS } from './stepTypeOptions';
import { StepCommandFields } from './StepCommandFields';
import { StepKarafFields } from './StepKarafFields';
import { StepTargetFields } from './StepTargetFields';
import { StepDbQueryFields } from './StepDbQueryFields';

interface ProfileEditorStepDetailsProps {
  step: AutomationStep | null;
  stepIndex: number | null;
  dbConnections: DatabaseConnectionConfig[];
  globalDebugPort: number;
  onUpdate: (fields: Partial<AutomationStep>) => void;
  onSelectFile: () => void;
  onSelectDirectory: () => void;
}

const LABEL = 'block text-xs font-semibold text-muted-foreground mb-1';
const INPUT =
  'w-full bg-input/50 border border-border rounded-lg px-3 py-2 text-xs text-foreground focus:outline-hidden focus:ring-1 focus:ring-primary';

export const ProfileEditorStepDetails: React.FC<ProfileEditorStepDetailsProps> = ({
  step,
  stepIndex,
  dbConnections,
  globalDebugPort,
  onUpdate,
  onSelectFile,
  onSelectDirectory
}) => {
  const id = useId();

  if (!step) {
    return (
      <div className="flex-1 overflow-y-auto p-6 bg-background">
        <EmptyState icon={Layers} title="Nenhuma etapa selecionada" description="Escolha uma etapa à esquerda ou adicione uma nova." />
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-6 bg-background">
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
          <h3 className="text-sm font-bold text-foreground truncate">
            Etapa {(stepIndex ?? 0) + 1}: <span className="text-primary">{step.name}</span>
          </h3>
          <label className="flex items-center gap-2 cursor-pointer text-xs shrink-0">
            <input
              type="checkbox"
              checked={step.enabled !== false}
              onChange={(e) => onUpdate({ enabled: e.target.checked })}
              className="rounded border-border text-primary focus:ring-primary"
            />
            <span className="text-foreground font-medium">Ativa</span>
          </label>
        </div>

        <div role="group" aria-labelledby={`${id}-type`}>
          <span id={`${id}-type`} className={LABEL}>
            O que a etapa faz
          </span>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
            {STEP_TYPE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const isChosen = step.type === opt.type;
              return (
                <button
                  key={opt.type}
                  type="button"
                  aria-pressed={isChosen}
                  onClick={() => onUpdate({ type: opt.type })}
                  className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-left transition-all ${
                    isChosen
                      ? 'border-primary bg-primary/10 text-foreground ring-1 ring-primary'
                      : 'border-border/70 hover:bg-muted/40 text-muted-foreground'
                  }`}
                >
                  <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${isChosen ? 'text-primary' : ''}`} />
                  <div>
                    <p className="text-xs font-semibold text-foreground">{STEP_TYPE_LABEL[opt.type]}</p>
                    <p className="text-2xs text-muted-foreground leading-tight">{opt.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor={`${id}-name`} className={LABEL}>
            Nome da etapa
          </label>
          <input
            id={`${id}-name`}
            type="text"
            value={step.name}
            onChange={(e) => onUpdate({ name: e.target.value })}
            placeholder="Ex: Docker Postgres, SSO Auth, Gateway, API Backend..."
            className={INPUT}
          />
        </div>

        {step.type === 'command' && (
          <StepCommandFields step={step} onUpdate={onUpdate} onSelectFile={onSelectFile} onSelectDirectory={onSelectDirectory} />
        )}
        {step.type === 'karaf' && <StepKarafFields step={step} globalDebugPort={globalDebugPort} onUpdate={onUpdate} />}
        <StepTargetFields step={step} onUpdate={onUpdate} />
        {step.type === 'db-query' && <StepDbQueryFields step={step} dbConnections={dbConnections} onUpdate={onUpdate} />}

        <div className="pt-3 border-t border-border/60 grid grid-cols-2 gap-4">
          <div>
            <label htmlFor={`${id}-delay`} className={LABEL}>
              Espera antes da próxima etapa (segundos)
            </label>
            <input
              id={`${id}-delay`}
              type="number"
              min={0}
              max={60}
              value={step.delayAfterSeconds ?? 2}
              onChange={(e) => onUpdate({ delayAfterSeconds: parseInt(e.target.value || '0', 10) })}
              className={INPUT}
            />
          </div>

          {step.port && step.type !== 'kill-port' ? (
            <div className="flex flex-col justify-center">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-foreground">
                <input
                  type="checkbox"
                  checked={step.waitForPort ?? false}
                  onChange={(e) => onUpdate({ waitForPort: e.target.checked })}
                  className="rounded border-border text-primary focus:ring-primary"
                />
                <span>Só seguir quando a porta {step.port} responder</span>
              </label>
              <p className="text-2xs text-muted-foreground mt-1 ml-6">Espera até 30 segundos.</p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
