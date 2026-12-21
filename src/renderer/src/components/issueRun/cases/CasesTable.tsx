import React from 'react';
import type { IssueRunCase } from '../../../../../shared/issueRun';

/** Tabela de casos com caixa de seleção; a marcação é devolvida ao pai, que grava e desfaz em erro. */
export const CasesTable: React.FC<{ cases: IssueRunCase[]; onToggle: (key: string, checked: boolean) => void }> = ({ cases, onToggle }) => (
  <div className="rounded-xl border border-border overflow-hidden">
    <table className="w-full text-sm">
      <caption className="sr-only">Casos de teste da issue</caption>
      <thead className="bg-muted/50 text-xs text-muted-foreground">
        <tr>
          <th scope="col" className="w-12 px-4 py-2.5 text-left font-medium">
            <span className="sr-only">Selecionar</span>
          </th>
          <th scope="col" className="px-2 py-2.5 text-left font-medium">
            Caso
          </th>
          <th scope="col" className="px-2 py-2.5 text-left font-medium">
            Nome
          </th>
        </tr>
      </thead>
      <tbody>
        {cases.map((c) => (
          <tr key={c.key} className="border-t border-border">
            <td className="px-4 py-3">
              <input
                type="checkbox"
                checked={c.selected}
                onChange={(e) => onToggle(c.key, e.target.checked)}
                aria-label={`Executar ${c.key}`}
                className="w-4 h-4 accent-primary cursor-pointer"
              />
            </td>
            <td className="px-2 py-3 font-mono font-semibold text-foreground whitespace-nowrap">{c.key}</td>
            <td className="px-2 py-3 text-foreground">
              {c.name}
              {c.manual && <span className="ml-2 px-2 py-0.5 rounded-full bg-muted text-2xs text-muted-foreground">à mão</span>}
              {c.inCycle === false && <span className="ml-2 px-2 py-0.5 rounded-full bg-warning/15 text-2xs font-medium text-warning">fora do ciclo</span>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
