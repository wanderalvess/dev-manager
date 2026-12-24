import React from 'react';
import type { QaStepExecutionResult } from '../../../../../shared/types';
import {
  getAssertionBadgeClass,
  getAssertionBadgeLabel,
  getAssertionRowClass
} from '../../../utils/qaRunnerUtils';

interface QaRunnerAssertionsTableProps {
  step: QaStepExecutionResult;
}

export const QaRunnerAssertionsTable: React.FC<QaRunnerAssertionsTableProps> = ({ step }) => {
  if (step.error) {
    return (
      <div className="p-3 rounded-md bg-danger/10 text-danger text-xs font-mono">
        <b className="font-bold">A consulta falhou:</b> {step.error}
      </div>
    );
  }

  if (step.assertions.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        Este passo não tem verificações. {step.rowCount} registro(s) retornado(s).
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs border-collapse">
        <thead>
          <tr className="border-b border-border text-[13px] text-muted-foreground">
            <th className="py-1 px-2 w-48">Coluna</th>
            <th className="py-1 px-2 w-40">Esperado</th>
            <th className="py-1 px-2 w-40">No banco</th>
            <th className="py-1 px-2 w-24 text-center">Resultado</th>
            <th className="py-1 px-2">Motivo</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/40 font-mono text-2xs">
          {step.assertions.map((ass) => (
            <tr key={ass.assertionId} className={getAssertionRowClass(ass.status)}>
              <td className="py-1.5 px-2 font-semibold text-foreground">{ass.column}</td>
              <td className="py-1.5 px-2 text-muted-foreground">{ass.expectedDisplay}</td>
              <td className="py-1.5 px-2 font-semibold text-foreground">{ass.actualDisplay}</td>
              <td className="py-1.5 px-2 text-center">
                <span
                  className={`px-1.5 py-0.2 rounded text-xs font-semibold inline-block border ${getAssertionBadgeClass(ass.status)}`}
                >
                  {getAssertionBadgeLabel(ass.status)}
                </span>
              </td>
              <td className="py-1.5 px-2 text-2xs font-sans text-muted-foreground">
                {ass.message || '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
