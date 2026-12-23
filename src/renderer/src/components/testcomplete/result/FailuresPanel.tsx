import React from 'react';
import { ListOrdered, Search, X } from 'lucide-react';
import { areaName } from '../../../../../shared/testCompleteAnalysis';
import type { TestCompleteScenario } from '../../../../../shared/testCompleteTypes';
import { failureReason } from '../../../../../shared/testCompleteText';
import type { FailureFilter } from '../../../utils/testCompleteView';
import { BUTTON_CLASS, LONG_TEXT_CLASS, Section, TABLE_CLASS, TD_CLASS, TH_CLASS } from '../Section';
import { FieldChips } from './CausesPanel';

interface FailuresPanelProps {
  scenarios: TestCompleteScenario[];
  total: number;
  levels: number;
  filter: FailureFilter;
  onText: (text: string) => void;
  onClearSelection: () => void;
  onSteps: (scenario: TestCompleteScenario) => void;
}

const COLUMNS = [
  ['Área', 'w-[22%]'],
  ['Cenário', 'w-[26%]'],
  ['Campos divergentes', 'w-[20%]'],
  ['Esperado → gravado, ou primeiro erro', 'w-[32%]']
] as const;
const FIRST_DETAILS = 3;

const Details: React.FC<{ lines: string[] }> = ({ lines }) => (
  <>
    {lines.slice(0, FIRST_DETAILS).map((line) => <span key={line} className="block">{line}</span>)}
    {lines.length > FIRST_DETAILS && (
      <details>
        <summary className="cursor-pointer text-muted-foreground">e mais {lines.length - FIRST_DETAILS}</summary>
        {lines.slice(FIRST_DETAILS).map((line) => <span key={line} className="block">{line}</span>)}
      </details>
    )}
  </>
);

export const FailuresPanel: React.FC<FailuresPanelProps> = ({ scenarios, total, levels, filter, onText, onClearSelection, onSteps }) => (
  <Section
    title="Cenários com falha"
    hint={scenarios.length === total ? `${total} nesta execução` : `Mostrando ${scenarios.length} de ${total}`}
    actions={
      <div className="flex flex-wrap items-center gap-2">
        {filter.label && (
          <button type="button" onClick={onClearSelection} title="Mostrar todas as falhas" className={`${BUTTON_CLASS} max-w-md`}>
            <span className="truncate">{filter.label}</span> <X className="w-3.5 h-3.5 shrink-0" />
          </button>
        )}
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={filter.text}
            onChange={(e) => onText(e.target.value)}
            placeholder="Cenário, área, campo ou erro"
            aria-label="Filtrar cenários com falha"
            className="h-8 w-64 pl-8 pr-2 rounded-[8px] border border-input bg-background text-xs text-foreground"
          />
        </div>
      </div>
    }
  >
    {scenarios.length === 0 ? (
      <p className="text-xs text-muted-foreground">Nenhuma falha com este filtro.</p>
    ) : (
      <div className="max-h-[32rem] overflow-auto rounded-lg border border-border">
        <table className={`${TABLE_CLASS} table-fixed min-w-[40rem]`}>
          <thead className="bg-muted sticky top-0">
            <tr>{COLUMNS.map(([title, width]) => <th key={title} scope="col" className={`${TH_CLASS} ${width}`}>{title}</th>)}</tr>
          </thead>
          <tbody>
            {scenarios.map((scenario, i) => {
              const { fields, details } = failureReason(scenario);
              return (
                <tr key={i}>
                  <td className={`${TD_CLASS} text-muted-foreground ${LONG_TEXT_CLASS}`}>{areaName(scenario, levels)}</td>
                  <td className={`${TD_CLASS} text-foreground ${LONG_TEXT_CLASS}`}>
                    {scenario.name}
                    <button type="button" onClick={() => onSteps(scenario)} className="mt-1 flex items-center gap-1 text-primary hover:underline cursor-pointer">
                      <ListOrdered className="w-3.5 h-3.5" /> Ver passo a passo
                    </button>
                  </td>
                  <td className={TD_CLASS}>{fields.length ? <FieldChips fields={fields} /> : '-'}</td>
                  <td className={`${TD_CLASS} text-foreground ${LONG_TEXT_CLASS}`}><Details lines={details} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    )}
  </Section>
);
