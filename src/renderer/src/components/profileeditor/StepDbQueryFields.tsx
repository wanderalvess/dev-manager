import React, { useId } from 'react';
import type { AutomationStep, DatabaseConnectionConfig } from '../../../../shared/types';
import { getAppPage } from '../../utils/appPages';

interface StepDbQueryFieldsProps {
  step: AutomationStep;
  dbConnections: DatabaseConnectionConfig[];
  onUpdate: (fields: Partial<AutomationStep>) => void;
}

const LABEL = 'block text-xs font-semibold text-muted-foreground mb-1';
const INPUT =
  'w-full bg-input/50 border border-border rounded-lg px-3 py-2 text-xs text-foreground focus:outline-hidden focus:ring-1 focus:ring-primary';

export const StepDbQueryFields: React.FC<StepDbQueryFieldsProps> = ({ step, dbConnections, onUpdate }) => {
  const id = useId();
  return (
    <>
      <div>
        <label htmlFor={`${id}-connection`} className={LABEL}>
          Conexão de banco
        </label>
        <select
          id={`${id}-connection`}
          value={step.dbConnectionId || ''}
          onChange={(e) => onUpdate({ dbConnectionId: e.target.value })}
          className={INPUT}
        >
          <option value="">Selecione uma conexão salva...</option>
          {dbConnections.map((conn) => (
            <option key={conn.id} value={conn.id}>
              {conn.name} ({conn.type})
            </option>
          ))}
        </select>
        {dbConnections.length === 0 && (
          <p className="text-2xs text-warning mt-1">
            Nenhuma conexão salva. Cadastre uma na tela {getAppPage('database').label} primeiro.
          </p>
        )}
      </div>

      <div>
        <label htmlFor={`${id}-sql`} className={LABEL}>
          SQL
        </label>
        <textarea
          id={`${id}-sql`}
          value={step.sql || ''}
          onChange={(e) => onUpdate({ sql: e.target.value })}
          rows={5}
          placeholder={`UPDATE tb_parametro SET valor = '{{localIp}}' WHERE parametro LIKE 'IP';`}
          className={`${INPUT} font-mono`}
        />
        <p className="text-2xs text-muted-foreground mt-1">
          O Hub troca <code className="font-mono">{'{{localIp}}'}</code> pelo IP desta máquina e{' '}
          <code className="font-mono">{'{{wslIp}}'}</code> pelo IP da distro WSL ativa.
        </p>
      </div>
    </>
  );
};
