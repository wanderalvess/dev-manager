import React from 'react';
import type { TestExecutionResult } from '../../../../shared/types';
import { formatDurationSeconds, getExecutionStatusLabel } from '../../utils/testRunnersUtils';
import { StatusIcon } from '../quality/testrunners/testRunnersVisuals';

interface ExecutionSummaryProps {
  result: TestExecutionResult;
  actions?: React.ReactNode;
}

/** Resultado de uma execução de testes em uma linha, igual no TAUT e nos Test Runners. */
export const ExecutionSummary: React.FC<ExecutionSummaryProps> = ({ result, actions }) => (
  <div className="px-3 py-2 border-b border-border flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 shrink-0 text-xs">
    <div className="flex items-center gap-2 min-w-0">
      <StatusIcon status={result.status} className="w-4 h-4 shrink-0" />
      <strong className="text-foreground shrink-0">{getExecutionStatusLabel(result.status)}</strong>
      <span className="text-muted-foreground truncate" title={result.runnerName}>
        {result.runnerName}
      </span>
    </div>
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums text-muted-foreground">
      <span>{result.totalTests} no total</span>
      <span className={result.passedCount > 0 ? 'text-success' : ''}>{result.passedCount} aprovado(s)</span>
      <span className={result.failedCount > 0 ? 'text-danger' : ''}>{result.failedCount} com falha</span>
      {result.skippedCount > 0 && <span>{result.skippedCount} ignorado(s)</span>}
      <span>{formatDurationSeconds(result.durationMs)}</span>
      {actions}
    </div>
  </div>
);
