import React from 'react';
import { CheckCircle2, Loader2, Play, XCircle } from 'lucide-react';
import { MAX_CHECK_ROWS, type TestCompleteCheckResult } from '../../../../../shared/testCompleteCheck';
import { plural } from '../../../../../shared/testCompleteText';
import type { CheckState } from '../../../hooks/testcomplete/useTestCompleteCheck';
import { BUTTON_CLASS, LONG_TEXT_CLASS, TABLE_CLASS, TD_CLASS, TH_CLASS } from '../Section';

const Comparison: React.FC<{ result: TestCompleteCheckResult }> = ({ result }) => (
  <div className="space-y-1">
    <p className="flex items-center gap-2 text-xs font-medium text-foreground" role="status">
      {result.passed ? <CheckCircle2 className="w-4 h-4 text-success" /> : <XCircle className="w-4 h-4 text-warning" />}
      {result.passed ? 'Confere com o esperado' : 'Diferente do esperado'}
      <span className="font-normal text-muted-foreground">
        ({plural(result.rowCount, 'linha', 'linhas')} em {result.connection}; esperado de {result.source})
      </span>
    </p>
    {!result.passed && (
      <ul className={`list-disc pl-4 text-xs text-foreground ${LONG_TEXT_CLASS}`}>
        {result.problems.slice(0, 8).map((problem) => (
          <li key={problem}>{problem}</li>
        ))}
      </ul>
    )}
    {result.truncated && <p className="text-xs text-warning">O banco tem mais linhas: só as {MAX_CHECK_ROWS} primeiras foram lidas.</p>}
    <div className="max-h-80 overflow-auto rounded-lg border border-border">
      <table className={TABLE_CLASS}>
        <thead>
          <tr>
            {result.rows.length > 1 && <th className={TH_CLASS}>Linha</th>}
            <th className={TH_CLASS}>Campo</th>
            <th className={TH_CLASS}>Esperado</th>
            <th className={TH_CLASS}>Obtido</th>
          </tr>
        </thead>
        <tbody>
          {result.rows.flatMap((row, r) =>
            row.map((cell, c) => (
              <tr key={`${r} ${c}`} className={cell.ok ? '' : 'bg-warning/10'}>
                {result.rows.length > 1 && <td className={`${TD_CLASS} tabular-nums`}>{r + 1}</td>}
                <td className={`${TD_CLASS} font-mono`}>{result.columns[c]}</td>
                <td className={`${TD_CLASS} ${LONG_TEXT_CLASS} text-foreground tabular-nums`}>{cell.expected || 'vazio'}</td>
                <td className={`${TD_CLASS} ${LONG_TEXT_CLASS} text-foreground tabular-nums`}>
                  {cell.got === null ? 'não veio' : cell.got || 'vazio'}
                  {!cell.ok && <span className="sr-only"> (diferente)</span>}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  </div>
);

export const CheckRun: React.FC<{ state: CheckState }> = ({ state }) => (
  <div className="space-y-2">
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <button type="button" onClick={state.run} disabled={state.blocked !== null || state.running} className={BUTTON_CLASS}>
        {state.running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />} Rodar e comparar
      </button>
      {state.blocked ? (
        <span className="text-muted-foreground">{state.blocked}</span>
      ) : (
        state.target && (
          <span className={state.target.production ? 'text-warning font-medium' : 'text-muted-foreground'}>
            Roda o SELECT em {state.target.name}
            {state.target.production ? ' (produção)' : state.target.readOnly ? ' (somente leitura)' : ''}
          </span>
        )
      )}
    </div>
    {state.error && (
      <p role="alert" className={`text-xs rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-foreground ${LONG_TEXT_CLASS}`}>
        {state.error}
      </p>
    )}
    {state.result && <Comparison result={state.result} />}
  </div>
);
