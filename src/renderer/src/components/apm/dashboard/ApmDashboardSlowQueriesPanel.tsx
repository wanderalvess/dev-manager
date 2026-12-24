import React from 'react';
import { Database } from 'lucide-react';
import { SlowQueryMetricsSummary } from '../../../../../shared/types';
import { getAppPage } from '../../../utils/appPages';
import { formatDuration, latencyBadgeClass, latencySeverity, splitSqlTokens } from '../../../utils/apmUiUtils';
import { isWinThorTable } from '../../../utils/apmDashboardUtils';

interface ApmDashboardSlowQueriesPanelProps {
  slowQueries: SlowQueryMetricsSummary[];
  onSelectTrace: (traceId: string) => void;
  onOpenInDatabase?: (statement: string) => void;
}

const SEVERITY_LABEL = { FAST: 'Normal', NORMAL: 'Normal', SLOW: 'Lenta', CRITICAL: 'Muito lenta' } as const;
const ACTION_CLASS =
  'h-7 px-2 rounded-lg border border-border bg-card hover:bg-muted text-foreground text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer';

export const ApmDashboardSlowQueriesPanel: React.FC<ApmDashboardSlowQueriesPanelProps> = ({
  slowQueries,
  onSelectTrace,
  onOpenInDatabase
}) => (
  <div className="p-4 rounded-xl bg-card border border-border shadow-2xs flex flex-col gap-3 min-w-0">
    <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
      <Database className="w-4 h-4 text-warning" aria-hidden="true" />
      Consultas SQL mais lentas
    </h2>

    {slowQueries.length === 0 ? (
      <p className="text-xs text-muted-foreground py-4 text-center">Nenhuma consulta SQL capturada ainda.</p>
    ) : (
      <div className="divide-y divide-border">
        {slowQueries.slice(0, 5).map((query, i) => (
          <div key={`${query.statement.slice(0, 40)}-${i}`} className="py-2.5 flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0 text-xs text-muted-foreground tabular-nums">
                <span className={`text-2xs px-1.5 py-0.5 rounded font-bold shrink-0 ${latencyBadgeClass(query.maxDurationMs)}`}>
                  {SEVERITY_LABEL[latencySeverity(query.maxDurationMs)]}
                </span>
                <span>
                  máx. <strong className="text-foreground">{formatDuration(query.maxDurationMs)}</strong> · média{' '}
                  {formatDuration(query.avgDurationMs)} · {query.executionCount}x
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {onOpenInDatabase && (
                  <button
                    type="button"
                    title="Copia o SQL e abre a tela"
                    onClick={() => onOpenInDatabase(query.statement)}
                    className={ACTION_CLASS}
                  >
                    {getAppPage('database')?.label}
                  </button>
                )}
                {query.sampleTraceId && (
                  <button type="button" onClick={() => onSelectTrace(query.sampleTraceId)} className={ACTION_CLASS}>
                    Ver trace
                  </button>
                )}
              </div>
            </div>
            <div className="p-2 rounded bg-muted font-mono text-2xs overflow-x-auto whitespace-pre leading-relaxed">
              {splitSqlTokens(query.statement).map((token, index) => (
                <span
                  key={index}
                  className={
                    token.isKeyword
                      ? 'text-warning font-bold'
                      : isWinThorTable(token.text)
                      ? 'text-info font-semibold'
                      : 'text-foreground'
                  }
                >
                  {token.text}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    )}
  </div>
);
