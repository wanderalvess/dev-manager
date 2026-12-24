import React, { useId } from 'react';
import type { AutomationStep } from '../../../../shared/types';

interface StepKarafFieldsProps {
  step: AutomationStep;
  globalDebugPort: number;
  onUpdate: (fields: Partial<AutomationStep>) => void;
}

const LABEL = 'block text-xs font-semibold text-muted-foreground mb-1';
const INPUT =
  'w-full bg-input/50 border border-border rounded-lg px-3 py-2 text-xs text-foreground focus:outline-hidden focus:ring-1 focus:ring-primary';

export const StepKarafFields: React.FC<StepKarafFieldsProps> = ({ step, globalDebugPort, onUpdate }) => {
  const id = useId();
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor={`${id}-mode`} className={LABEL}>
            Onde abrir
          </label>
          <select
            id={`${id}-mode`}
            value={step.launchMode || 'wt'}
            onChange={(e) => onUpdate({ launchMode: e.target.value as 'wt' | 'cmd' | 'embedded' })}
            className={INPUT}
          >
            <option value="wt">Windows Terminal (abas agrupadas)</option>
            <option value="cmd">Janela CMD separada</option>
            <option value="embedded">Console do Hub</option>
          </select>
        </div>

        <div>
          <label htmlFor={`${id}-port`} className={LABEL}>
            Porta de debug (JDWP)
          </label>
          <input
            id={`${id}-port`}
            type="number"
            value={step.port ?? ''}
            onChange={(e) => onUpdate({ port: e.target.value ? parseInt(e.target.value, 10) : undefined })}
            placeholder={String(globalDebugPort)}
            className={`${INPUT} font-mono`}
          />
          <p className="text-2xs text-muted-foreground mt-1">Em branco, usa a porta das Configurações ({globalDebugPort}).</p>
        </div>
      </div>

      <div className="p-3 bg-muted/30 border border-border/60 rounded-lg text-xs space-y-2 text-muted-foreground">
        <p>
          Roda o script configurado (<code>winthor.bat</code> ou <code>karaf.bat</code>) com o argumento <code>debug</code>, na pasta <code>bin</code>.
        </p>
        <p>
          Se aparecer <em>"transport error 202: bind failed: Permission denied"</em>, o Windows reservou essa porta: use{' '}
          <strong>5006</strong> ou <strong>5050</strong> aqui e a mesma porta no Remote JVM Debug do IntelliJ.
        </p>
      </div>
    </div>
  );
};
