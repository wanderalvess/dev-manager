import React from 'react';
import { countByStatus } from '../../../../../shared/testCompleteAnalysis';
import type { TestCompleteRun } from '../../../../../shared/testCompleteTypes';
import { formatDuration, formatPercent, formatStart } from '../../../../../shared/testCompleteText';
import { Section, TABLE_CLASS, TD_CLASS, TH_CLASS } from '../Section';
import { StatusBar, StatusLegend } from './StatusBars';

const COLUMNS = ['Início', 'Resultado', 'Aprovação', 'Cenários', 'Falhas', 'Mensagens de erro', 'Duração', 'Máquina', 'Usuário', 'Arquivo'];

/** Uma linha por execução, da mais antiga para a mais nova: a coluna Resultado mostra a evolução. */
export const RunsPanel: React.FC<{ runs: TestCompleteRun[] }> = ({ runs }) => {
  const rows = runs.map((run) => ({ run, counts: countByStatus(run.scenarios) }));
  const max = Math.max(...rows.map((row) => row.counts.total));
  return (
    <Section
      title={runs.length > 1 ? 'Evolução entre execuções' : 'Execução lida'}
      hint="Conta os cenários com log de teste próprio. O TestComplete informa um número maior porque também conta os grupos."
      actions={<StatusLegend showOther={rows.some((row) => row.counts.other > 0)} />}
    >
      <div className="overflow-x-auto">
        <table className={TABLE_CLASS}>
          <thead><tr>{COLUMNS.map((title) => <th key={title} scope="col" className={TH_CLASS}>{title}</th>)}</tr></thead>
          <tbody>
            {rows.map(({ run, counts }, i) => (
              <tr key={i} className="text-foreground">
                <td className={`${TD_CLASS} whitespace-nowrap`}>{formatStart(run.startedAt)}</td>
                <td className={`${TD_CLASS} w-1/4 min-w-[10rem]`}><StatusBar counts={counts} max={max} /></td>
                <td className={`${TD_CLASS} tabular-nums`}>{formatPercent(counts.passed, counts.total)}</td>
                <td className={`${TD_CLASS} tabular-nums`}>{counts.total}</td>
                <td className={`${TD_CLASS} tabular-nums`}>{counts.failed}</td>
                <td className={`${TD_CLASS} tabular-nums`}>{run.errorMessages ?? '-'}</td>
                <td className={`${TD_CLASS} whitespace-nowrap`}>{formatDuration(run.durationMinutes)}</td>
                <td className={TD_CLASS}>{run.machine || '-'}</td>
                <td className={TD_CLASS}>{run.user || '-'}</td>
                <td className={`${TD_CLASS} break-all`}>{run.fileName}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
};
