import React from 'react';
import { ArrowRightLeft, History } from 'lucide-react';
import type { TestExecutionResult } from '../../../../../shared/types';
import { formatDurationSeconds } from '../../../utils/testRunnersUtils';
import { EmptyState } from '../../ui/LoadState';
import { StatusIcon } from './testRunnersVisuals';

interface HistoryListProps {
  history: TestExecutionResult[];
  canSync: boolean;
  onViewLog: (item: TestExecutionResult) => void;
  onSync: (runnerId: string, result: TestExecutionResult) => void;
}

export const HistoryList: React.FC<HistoryListProps> = ({ history, canSync, onViewLog, onSync }) => (
  <div className="flex-1 min-h-0 overflow-y-auto">
    {history.length === 0 ? (
      <EmptyState icon={History} title="Nenhuma execução ainda" />
    ) : (
      <ul className="divide-y divide-border">
        {history.map((item) => (
          <li key={item.id} className="px-3 py-2.5 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <StatusIcon status={item.status} className="w-4 h-4 shrink-0" />
                <span className="font-semibold text-foreground truncate">{item.runnerName}</span>
                <span className="text-muted-foreground shrink-0">{new Date(item.executedAt).toLocaleString('pt-BR')}</span>
              </div>
              <div className="flex items-center gap-3 text-muted-foreground tabular-nums">
                <span className={item.passedCount > 0 ? 'text-success' : ''}>{item.passedCount} aprovado(s)</span>
                <span className={item.failedCount > 0 ? 'text-danger' : ''}>{item.failedCount} com falha</span>
                <span>{formatDurationSeconds(item.durationMs)}</span>
              </div>
            </div>

            {item.summaryMessage && <p className="text-xs text-muted-foreground line-clamp-1" title={item.summaryMessage}>{item.summaryMessage}</p>}

            <div className="flex items-center gap-4 text-xs">
              <button type="button" onClick={() => onViewLog(item)} className="text-primary hover:underline cursor-pointer">
                Ver a saída
              </button>
              {canSync && !!item.linkedValidationItemIds?.length && (
                <button type="button" onClick={() => onSync(item.runnerId, item)} className="text-primary hover:underline flex items-center gap-1 cursor-pointer">
                  <ArrowRightLeft className="w-3 h-3" />
                  Atualizar a Matriz
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    )}
  </div>
);
