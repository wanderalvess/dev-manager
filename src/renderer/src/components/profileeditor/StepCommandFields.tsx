import React, { useId } from 'react';
import { FolderOpen } from 'lucide-react';
import type { AutomationStep } from '../../../../shared/types';

interface StepCommandFieldsProps {
  step: AutomationStep;
  onUpdate: (fields: Partial<AutomationStep>) => void;
  onSelectFile: () => void;
  onSelectDirectory: () => void;
}

const LABEL = 'block text-xs font-semibold text-muted-foreground';
const INPUT =
  'w-full bg-input/50 border border-border rounded-lg px-3 py-2 text-xs text-foreground focus:outline-hidden focus:ring-1 focus:ring-primary';

export const StepCommandFields: React.FC<StepCommandFieldsProps> = ({ step, onUpdate, onSelectFile, onSelectDirectory }) => {
  const id = useId();
  return (
    <>
      <div>
        <div className="flex items-center justify-between mb-1">
          <label htmlFor={`${id}-command`} className={LABEL}>
            Comando
          </label>
          <button type="button" onClick={onSelectFile} className="text-2xs text-primary hover:underline flex items-center gap-1">
            <FolderOpen className="w-3 h-3" /> Selecionar arquivo .bat/.cmd
          </button>
        </div>
        <input
          id={`${id}-command`}
          type="text"
          value={step.command || ''}
          onChange={(e) => onUpdate({ command: e.target.value })}
          placeholder="Ex: .\gradlew.bat bootRun, npm run dev, docker start banco-re, bats\_run-api.bat"
          className={`${INPUT} font-mono`}
        />
      </div>

      <div>
        <div className="flex items-center justify-between mb-1">
          <label htmlFor={`${id}-cwd`} className={LABEL}>
            Pasta onde o comando roda
          </label>
          <button type="button" onClick={onSelectDirectory} className="text-2xs text-primary hover:underline flex items-center gap-1">
            <FolderOpen className="w-3 h-3" /> Procurar pasta
          </button>
        </div>
        <input
          id={`${id}-cwd`}
          type="text"
          value={step.cwd || ''}
          onChange={(e) => onUpdate({ cwd: e.target.value })}
          placeholder="Ex: C:\projetos\minha-api ou .\minha-api"
          className={`${INPUT} font-mono`}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor={`${id}-mode`} className={`${LABEL} mb-1`}>
            Onde abrir
          </label>
          <select
            id={`${id}-mode`}
            value={step.launchMode || 'wt'}
            onChange={(e) => onUpdate({ launchMode: e.target.value as 'wt' | 'cmd' | 'background' })}
            className={INPUT}
          >
            <option value="wt">Windows Terminal (abas agrupadas)</option>
            <option value="cmd">Janela CMD separada</option>
            <option value="background">Segundo plano (sem janela)</option>
          </select>
        </div>

        <div>
          <label htmlFor={`${id}-port`} className={`${LABEL} mb-1`}>
            Porta do serviço
          </label>
          <input
            id={`${id}-port`}
            type="number"
            value={step.port || ''}
            onChange={(e) => onUpdate({ port: e.target.value ? parseInt(e.target.value, 10) : undefined })}
            placeholder="Ex: 8787, 8080, 8888, 3000..."
            className={INPUT}
          />
          <p className="text-2xs text-muted-foreground mt-1">É por ela que o Hub sabe se está no ar e consegue parar.</p>
        </div>
      </div>
    </>
  );
};
