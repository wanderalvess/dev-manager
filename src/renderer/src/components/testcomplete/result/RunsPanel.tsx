import React from 'react';
import { ExternalLink, Loader2 } from 'lucide-react';
import { countByStatus } from '../../../../../shared/testCompleteAnalysis';
import type { TestCompleteResult } from '../../../../../shared/testCompleteTypes';
import { formatDuration, formatPercent, formatStart } from '../../../../../shared/testCompleteText';
import { useOpenFullLog } from '../../../hooks/testcomplete/useOpenFullLog';
import { LONG_TEXT_CLASS, Section, TABLE_CLASS, TD_CLASS, TH_CLASS } from '../Section';
import { StatusBar, StatusLegend } from './StatusBars';

const COLUMNS = ['Início', 'Resultado', 'Aprovação', 'Cenários', 'Falhas', 'Mensagens de erro', 'Duração', 'Máquina', 'Usuário', 'Arquivo'];

/** Uma linha por execução, da mais antiga para a mais nova: a coluna Resultado mostra a evolução. */
export const RunsPanel: React.FC<TestCompleteResult> = ({ runs, logs }) => {
  const { openingPath, open } = useOpenFullLog();
  const rows = runs.map((run, i) => ({ run, log: logs[i], counts: countByStatus(run.scenarios) }));
  const unavailable = rows.filter((row) => row.log.problem);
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
            {rows.map(({ run, log, counts }) => (
              <tr key={log.filePath} className="text-foreground">
                <td className={`${TD_CLASS} whitespace-nowrap`}>
                  {formatStart(run.startedAt)}
                  {/* Junto da data, e não na última coluna: numa janela estreita, a tabela rola de lado e o esconderia. */}
                  <button
                    type="button"
                    onClick={() => open(log.filePath)}
                    disabled={log.problem !== null || openingPath !== null}
                    title={log.problem ?? undefined}
                    className="mt-1 flex items-center gap-1 text-primary underline-offset-2 hover:underline cursor-pointer disabled:text-muted-foreground disabled:no-underline disabled:cursor-not-allowed"
                  >
                    {openingPath === log.filePath ? <Loader2 className="w-3 h-3 animate-spin" /> : <ExternalLink className="w-3 h-3" />}
                    Abrir log completo
                  </button>
                </td>
                <td className={`${TD_CLASS} w-1/4 min-w-[10rem]`}><StatusBar counts={counts} max={max} /></td>
                <td className={`${TD_CLASS} tabular-nums`}>{formatPercent(counts.passed, counts.total)}</td>
                <td className={`${TD_CLASS} tabular-nums`}>{counts.total}</td>
                <td className={`${TD_CLASS} tabular-nums`}>{counts.failed}</td>
                <td className={`${TD_CLASS} tabular-nums`}>{run.errorMessages ?? '-'}</td>
                <td className={`${TD_CLASS} whitespace-nowrap`}>{formatDuration(run.durationMinutes)}</td>
                <td className={`${TD_CLASS} whitespace-nowrap`}>{run.machine || '-'}</td>
                <td className={TD_CLASS}>{run.user || '-'}</td>
                <td className={`${TD_CLASS} min-w-[11rem] ${LONG_TEXT_CLASS}`} title={log.filePath}>{run.fileName}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {unavailable.map(({ run, log }) => (
        <p key={log.filePath} className="mt-2 text-xs text-foreground break-words">
          <strong className="font-semibold">{run.fileName}:</strong> {log.problem}
        </p>
      ))}
      <p className="mt-2 text-xs text-muted-foreground">
        <strong className="font-semibold">Abrir log completo</strong> mostra no navegador o log original do TestComplete, só nesta máquina. Precisa do Hub aberto e do
        .mht no mesmo lugar; sem ele, o resultado da análise continua disponível.
      </p>
    </Section>
  );
};
