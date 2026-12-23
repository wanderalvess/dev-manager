import React from 'react';
import { X } from 'lucide-react';
import { LONG_TEXT_CLASS, Section, TABLE_CLASS, TD_CLASS, TH_CLASS } from '../Section';

export const SuiteRoutines: React.FC<{ routines: Record<string, string>; onRemove: (suite: string) => void }> = ({ routines, onRemove }) => {
  const entries = Object.entries(routines);
  if (entries.length === 0) return null;
  return (
    <Section title="Suítes e rotinas" hint="O que você confirmou ao abrir o passo a passo de uma falha. Apague para o Hub perguntar de novo.">
      <table className={TABLE_CLASS}>
        <thead>
          <tr>
            <th className={TH_CLASS}>Suíte do log</th>
            <th className={TH_CLASS}>Rotina</th>
            <th className={TH_CLASS}>
              <span className="sr-only">Ações</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {entries.map(([suite, routine]) => (
            <tr key={suite}>
              <td className={`${TD_CLASS} ${LONG_TEXT_CLASS}`}>{suite}</td>
              <td className={`${TD_CLASS} ${LONG_TEXT_CLASS} text-foreground`}>{routine}</td>
              <td className={`${TD_CLASS} text-right`}>
                <button type="button" onClick={() => onRemove(suite)} aria-label={`Esquecer a rotina da suíte ${suite}`} className="p-1 rounded-md hover:bg-muted cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  );
};
