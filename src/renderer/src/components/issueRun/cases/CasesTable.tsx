import React from 'react';
import type { IssueRunCase } from '../../../../../shared/issueRun';
import { selectableKeys } from '../../../utils/issueRunView';

interface CasesTableProps {
  cases: IssueRunCase[];
  onToggle: (key: string, checked: boolean) => void;
  onToggleAll: (checked: boolean) => void;
}

/** "Marcar todos": cheio quando todos os executáveis estão marcados, meio-termo quando só parte. */
const ToggleAll: React.FC<Pick<CasesTableProps, 'cases' | 'onToggleAll'>> = ({ cases, onToggleAll }) => {
  const keys = new Set(selectableKeys(cases));
  const all = keys.size > 0 && cases.every((c) => c.selected || !keys.has(c.key));
  const some = cases.some((c) => c.selected);
  return (
    <input
      type="checkbox"
      ref={(el) => {
        if (el) el.indeterminate = some && !all;
      }}
      checked={all}
      disabled={keys.size === 0 && !some}
      onChange={() => onToggleAll(!all)}
      aria-label="Marcar todos os casos"
      title={all ? 'Desmarcar todos' : 'Marcar todos (menos os fora do ciclo)'}
      className="w-4 h-4 accent-primary cursor-pointer align-middle"
    />
  );
};

/** Tabela de casos com caixa de seleção (a linha toda marca); a marcação é devolvida ao pai, que grava e desfaz em erro. */
export const CasesTable: React.FC<CasesTableProps> = ({ cases, onToggle, onToggleAll }) => (
  <div className="rounded-xl border border-border overflow-hidden">
    <table className="w-full text-sm">
      <caption className="sr-only">Casos de teste da issue</caption>
      <thead className="bg-muted/50 text-xs text-muted-foreground">
        <tr>
          <th scope="col" className="w-12 px-4 py-2.5 text-left font-medium">
            <ToggleAll cases={cases} onToggleAll={onToggleAll} />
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
          <tr
            key={c.key}
            className="border-t border-border hover:bg-muted/40 cursor-pointer"
            onClick={(e) => {
              // A caixa já trata o próprio clique; e quem está selecionando texto para copiar não quer marcar.
              if (e.target instanceof HTMLInputElement || window.getSelection()?.toString()) return;
              onToggle(c.key, !c.selected);
            }}
          >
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
              {c.selected && !c.sessionId && c.error && <p className="mt-1 text-xs text-danger break-words">Não consegui preparar este caso: {c.error}</p>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
