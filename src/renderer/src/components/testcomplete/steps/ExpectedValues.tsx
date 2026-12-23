import React from 'react';
import type { TestCompleteTable } from '../../../../../shared/testCompleteStepTypes';
import { plural } from '../../../../../shared/testCompleteText';
import { expectedView } from '../../../utils/testCompleteStepView';
import { LONG_TEXT_CLASS, TABLE_CLASS, TD_CLASS, TH_CLASS } from '../Section';

/** Até este número de linhas os campos ficam um embaixo do outro, sem rolar para o lado. */
const TRANSPOSED_ROWS = 3;

export const ExpectedValues: React.FC<{ table: TestCompleteTable; values: ReadonlyMap<string, string> }> = ({ table, values }) => {
  const source = `${table.file}, aba ${table.sheet}`;
  if (table.problem) {
    return (
      <p className="text-xs rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-foreground">
        Valores esperados não encontrados ({source}): {table.problem}.
      </p>
    );
  }
  const { columns, rows, zeros } = expectedView(table, values);
  const transposed = rows.length <= TRANSPOSED_ROWS;
  const rowLabel = (i: number) => (rows.length === 1 ? 'Esperado' : `Esperado, linha ${i + 1}`);
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium text-foreground mb-1">
        Valores esperados <span className="font-normal text-muted-foreground">({source})</span>
      </p>
      <div className="overflow-x-auto rounded-lg border border-border">
        {transposed ? (
          <table className={TABLE_CLASS}>
            <thead>
              <tr>
                <th className={TH_CLASS}>Campo</th>
                {rows.map((_, i) => (
                  <th key={i} className={TH_CLASS}>
                    {rowLabel(i)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {columns.map((column, c) => (
                <tr key={`${column} ${c}`}>
                  <td className={`${TD_CLASS} font-mono`}>{column}</td>
                  {rows.map((row, r) => (
                    <td key={r} className={`${TD_CLASS} ${LONG_TEXT_CLASS} text-foreground tabular-nums`}>
                      {row[c]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className={TABLE_CLASS}>
            <thead>
              <tr>
                {columns.map((column, c) => (
                  <th key={`${column} ${c}`} className={`${TH_CLASS} font-mono`}>
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) => (
                    <td key={c} className={`${TD_CLASS} text-foreground tabular-nums`}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {zeros.length > 0 && (
        <details className="text-xs text-muted-foreground mt-1">
          <summary className="cursor-pointer">{plural(zeros.length, 'campo zerado ou vazio', 'campos zerados ou vazios')}</summary>
          <p className={`mt-1 font-mono ${LONG_TEXT_CLASS}`}>{zeros.map((z) => `${z.column} = ${z.value || 'vazio'}`).join(', ')}</p>
        </details>
      )}
    </div>
  );
};
