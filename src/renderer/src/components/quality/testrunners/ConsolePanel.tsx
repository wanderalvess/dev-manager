import React from 'react';
import { ArrowRightLeft, CornerUpLeft, History, Square, Terminal, Trash2 } from 'lucide-react';
import type { TestExecutionResult } from '../../../../../shared/types';
import type { TestRunnersRightTab } from '../../../hooks/quality/testrunners/useTestRunners';
import { ExecutionConsole } from '../../console/ExecutionConsole';
import { ExecutionSummary } from '../../console/ExecutionSummary';
import { HistoryList } from './HistoryList';

interface ConsolePanelProps {
  activeTab: TestRunnersRightTab;
  onTabChange: (tab: TestRunnersRightTab) => void;
  history: TestExecutionResult[];
  runningRunnerId: string | null;
  output: string;
  result: TestExecutionResult | null;
  /** Execução do histórico aberta no console; a atual continua guardada à parte. */
  viewedHistory: TestExecutionResult | null;
  /** Existe uma execução desta sessão (em andamento ou terminada) para voltar. */
  hasLive: boolean;
  onBackToLive: () => void;
  canSync: boolean;
  onAbort: () => void;
  onClearConsole: () => void;
  onClearHistory: () => void;
  onViewLog: (item: TestExecutionResult) => void;
  onSync: (runnerId: string, result: TestExecutionResult) => void;
}

const tabClass = (active: boolean) =>
  `px-2.5 h-7 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
    active ? 'bg-card text-foreground border border-border' : 'text-muted-foreground hover:text-foreground border border-transparent'
  }`;

const SMALL_BUTTON =
  'h-7 px-2 rounded-lg border border-border bg-card hover:bg-muted text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors';

export const ConsolePanel: React.FC<ConsolePanelProps> = ({
  activeTab,
  onTabChange,
  history,
  runningRunnerId,
  output,
  result,
  viewedHistory,
  hasLive,
  onBackToLive,
  canSync,
  onAbort,
  onClearConsole,
  onClearHistory,
  onViewLog,
  onSync
}) => (
  <ExecutionConsole
    className="flex-1 min-w-0"
    heading={
      <div role="tablist" aria-label="Saída e histórico" className="flex items-center gap-1">
        <button type="button" role="tab" aria-selected={activeTab === 'console'} onClick={() => onTabChange('console')} className={tabClass(activeTab === 'console')}>
          <Terminal className="w-3.5 h-3.5" />
          Console
        </button>
        <button type="button" role="tab" aria-selected={activeTab === 'history'} onClick={() => onTabChange('history')} className={tabClass(activeTab === 'history')}>
          <History className="w-3.5 h-3.5" />
          Histórico ({history.length})
        </button>
      </div>
    }
    live={!!runningRunnerId && !viewedHistory}
    output={output}
    onClear={viewedHistory ? undefined : onClearConsole}
    actions={
      <>
        {runningRunnerId && (
          <button type="button" onClick={onAbort} className={`${SMALL_BUTTON} text-danger`}>
            <Square className="w-3 h-3 fill-current" />
            Interromper
          </button>
        )}
        {activeTab === 'history' && history.length > 0 && (
          <button type="button" onClick={onClearHistory} className={`${SMALL_BUTTON} text-danger`}>
            <Trash2 className="w-3 h-3" />
            Limpar histórico
          </button>
        )}
      </>
    }
    notice={
      activeTab === 'console' && viewedHistory ? (
        <div className="px-3 py-1.5 border-b border-border bg-info/10 text-xs text-foreground flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span>Log do histórico, de {new Date(viewedHistory.executedAt).toLocaleString('pt-BR')}</span>
          {hasLive && (
            <button type="button" onClick={onBackToLive} className={SMALL_BUTTON}>
              <CornerUpLeft className="w-3 h-3" />
              Voltar para a execução atual
            </button>
          )}
        </div>
      ) : undefined
    }
    summary={
      result ? (
        <ExecutionSummary
          result={result}
          actions={
            canSync && !!result.linkedValidationItemIds?.length ? (
              <button type="button" onClick={() => onSync(result.runnerId, result)} className={`${SMALL_BUTTON} text-foreground`}>
                <ArrowRightLeft className="w-3 h-3" />
                Atualizar a Matriz
              </button>
            ) : undefined
          }
        />
      ) : undefined
    }
    empty="Clique em Executar em um runner para ver a saída aqui."
  >
    {activeTab === 'history' ? <HistoryList history={history} canSync={canSync} onViewLog={onViewLog} onSync={onSync} /> : undefined}
  </ExecutionConsole>
);
