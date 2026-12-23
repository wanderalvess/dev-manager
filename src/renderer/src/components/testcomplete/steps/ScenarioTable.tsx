import React from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import type { LibrarySort, ScenarioLibrary, SortColumn } from '../../../utils/testCompleteLibraryView';
import type { ScenarioRow } from '../../../utils/testCompleteStepView';
import { LONG_TEXT_CLASS, TABLE_CLASS, TD_CLASS, TH_CLASS } from '../Section';

const BADGE = 'ml-2 px-1.5 rounded-full text-2xs';

interface Props {
  rows: ScenarioRow[];
  library: ScenarioLibrary;
  selected: string[];
  sort: LibrarySort;
  onSort: (sort: LibrarySort) => void;
  onToggle: (key: string) => void;
  onOpen: (row: ScenarioRow) => void;
}

export const ScenarioTable: React.FC<Props> = ({ rows, library, selected, sort, onSort, onToggle, onOpen }) => {
  /** Crescente, decrescente e de volta à ordem do plano. */
  const header = (column: SortColumn, label: string) => {
    const active = sort?.column === column;
    const next: LibrarySort = !active ? { column, descending: false } : sort.descending ? null : { column, descending: true };
    const Arrow = sort?.descending ? ArrowDown : ArrowUp;
    return (
      <th className={TH_CLASS} aria-sort={active ? (sort.descending ? 'descending' : 'ascending') : 'none'}>
        <button type="button" onClick={() => onSort(next)} className="inline-flex items-center gap-1 font-semibold cursor-pointer hover:text-foreground">
          {label} {active && <Arrow className="w-3 h-3" />}
        </button>
      </th>
    );
  };

  return (
    <div className="overflow-x-auto">
      <table className={TABLE_CLASS}>
        <thead>
          <tr>
            <th className={TH_CLASS}>
              <span className="sr-only">Marcar para o roteiro</span>
            </th>
            {header('name', 'Cenário')}
            {header('routine', 'Rotina e projeto')}
            {header('steps', 'Passos')}
            <th className={TH_CLASS}>Confere no banco</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const { scenario } = row;
            const entry = library.get(row.key);
            return (
              <tr key={row.key} className="hover:bg-muted/50">
                <td className={`${TD_CLASS} w-8`}>
                  <input
                    type="checkbox"
                    checked={selected.includes(row.key)}
                    disabled={scenario.problem !== null}
                    onChange={() => onToggle(row.key)}
                    aria-label={`Marcar ${scenario.name} para o roteiro`}
                  />
                </td>
                <td className={`${TD_CLASS} ${LONG_TEXT_CLASS}`}>
                  <button
                    type="button"
                    disabled={scenario.problem !== null}
                    onClick={() => onOpen(row)}
                    className="text-left font-semibold text-foreground hover:underline cursor-pointer disabled:cursor-default disabled:no-underline"
                  >
                    {scenario.name}
                  </button>
                  {entry?.changesData && <span className={`${BADGE} bg-warning/15 text-foreground`}>altera o banco</span>}
                  {!scenario.enabled && <span className={`${BADGE} bg-muted text-muted-foreground`}>desabilitado</span>}
                  <span className="block text-muted-foreground">{scenario.folders.join(' › ')}</span>
                  {scenario.problem && <span className="block text-warning">Sem passo a passo: {scenario.problem}.</span>}
                  {entry?.errors.map((error) => (
                    <span key={error} className="block text-warning">
                      {error}
                    </span>
                  ))}
                  {entry && entry.gaps > entry.errors.length && <span className="block text-warning">Há trechos que o Hub não leu.</span>}
                </td>
                <td className={`${TD_CLASS} ${LONG_TEXT_CLASS}`}>
                  <span className="text-foreground">
                    {row.routine} · {row.project}
                  </span>
                  <span className="block text-muted-foreground">
                    {scenario.unit ? `${scenario.unit}.` : ''}
                    {scenario.procedure}
                  </span>
                </td>
                <td className={`${TD_CLASS} text-foreground`}>{entry ? entry.steps : ''}</td>
                <td className={`${TD_CLASS} ${LONG_TEXT_CLASS} font-mono text-muted-foreground`}>{entry?.checkedTables.join(', ')}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
