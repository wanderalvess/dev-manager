import React from 'react';
import { RESULT_LABEL } from '../../../../../shared/evidenceTypes';
import type { IssueRunSendPreviewCase } from '../../../../../shared/issueRun';
import { VERDICT_TONE, overallVerdict, sendTotals } from '../../../utils/issueRunSend';
import { StatusChip } from './sendUi';

const TH = 'px-3 py-2 text-left text-xs font-medium text-muted-foreground';
const TD = 'px-3 py-2.5 align-top';

/** "Resumo do teste": um caso por linha, com o total no rodapé. Problemas do caso aparecem sob o nome. */
export const SummaryTable: React.FC<{ cases: IssueRunSendPreviewCase[] }> = ({ cases }) => {
  const totals = sendTotals(cases);
  const verdict = overallVerdict(cases);
  return (
    <div className="rounded-[12px] border border-border bg-card overflow-hidden">
      <table className="w-full text-sm">
        <caption className="sr-only">Resumo do teste, um caso por linha</caption>
        <thead className="bg-muted/50 border-b border-border">
          <tr>
            <th scope="col" className={TH}>
              Caso
            </th>
            <th scope="col" className={`${TH} text-right`}>
              Aprovados
            </th>
            <th scope="col" className={`${TH} text-right`}>
              Reprovados
            </th>
            <th scope="col" className={`${TH} text-right`}>
              Bloqueados
            </th>
            <th scope="col" className={`${TH} text-right`}>
              Pendentes
            </th>
            <th scope="col" className={`${TH} text-right`}>
              Prints
            </th>
            <th scope="col" className={TH}>
              Resultado
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {cases.map((c) => (
            <tr key={c.caseKey}>
              <th scope="row" className={`${TD} text-left font-normal`}>
                <div className="font-medium text-foreground">
                  <span className="font-mono text-xs text-muted-foreground mr-2">{c.caseKey}</span>
                  {c.name}
                </div>
                {c.problems.length > 0 && (
                  <ul className="mt-1 space-y-0.5 text-xs text-danger list-disc pl-4">
                    {c.problems.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                )}
              </th>
              <td className={`${TD} text-right tabular-nums`}>{c.summary.passed}</td>
              <td className={`${TD} text-right tabular-nums`}>{c.summary.failed}</td>
              <td className={`${TD} text-right tabular-nums`}>{c.summary.blocked}</td>
              <td className={`${TD} text-right tabular-nums ${c.summary.pending > 0 ? 'font-semibold text-warning' : ''}`}>{c.summary.pending}</td>
              <td className={`${TD} text-right tabular-nums`}>{c.prints}</td>
              <td className={TD}>
                <StatusChip tone={VERDICT_TONE[c.summary.verdict]} label={RESULT_LABEL[c.summary.verdict]} />
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot className="bg-muted/30 border-t border-border font-medium">
          <tr>
            <th scope="row" className={`${TD} text-left`}>
              Total ({cases.length} {cases.length === 1 ? 'caso' : 'casos'})
            </th>
            <td className={`${TD} text-right tabular-nums`}>{totals.passed}</td>
            <td className={`${TD} text-right tabular-nums`}>{totals.failed}</td>
            <td className={`${TD} text-right tabular-nums`}>{totals.blocked}</td>
            <td className={`${TD} text-right tabular-nums ${totals.pending > 0 ? 'text-warning' : ''}`}>{totals.pending}</td>
            <td className={`${TD} text-right tabular-nums`}>{totals.prints}</td>
            <td className={TD}>
              <StatusChip tone={VERDICT_TONE[verdict]} label={RESULT_LABEL[verdict]} />
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
};
