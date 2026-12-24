import React from 'react';
import { SearchX } from 'lucide-react';
import type { TraceSummary } from '../../../../shared/types';
import {
  formatDuration,
  getMethodBadgeClass,
  getStatusBadgeClass,
  latencySeverity,
  latencyTextClass
} from '../../utils/apmUiUtils';
import { EmptyState, UI_BUTTON_CLASS } from '../ui/LoadState';

export interface ApmTraceListProps {
  traces: TraceSummary[];
  /** Traces que passam no filtro mas não cabem na tabela. */
  hiddenCount: number;
  selectedTraceId: string | null;
  onSelectTrace: (traceId: string) => void;
  onResetFilters: () => void;
}

const BAR_CLASS = { FAST: 'bg-primary', NORMAL: 'bg-primary', SLOW: 'bg-warning', CRITICAL: 'bg-danger' } as const;

/** Só é exibida quando há traces em memória: lista vazia aqui é sempre efeito do filtro. */
export const ApmTraceList: React.FC<ApmTraceListProps> = ({
  traces, hiddenCount, selectedTraceId, onSelectTrace, onResetFilters
}) => {
  const maxDuration = traces.reduce((max, trace) => Math.max(max, trace.durationMs), 10);

  return (
    <section
      aria-label="Lista de traces"
      className={`h-full overflow-auto ${selectedTraceId ? 'w-[56%]' : 'w-full'}`}
    >
      {traces.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="Nenhum trace com esses filtros"
          action={
            <button type="button" onClick={onResetFilters} className={UI_BUTTON_CLASS}>
              Limpar filtros
            </button>
          }
          className="h-full"
        />
      ) : (
        <table className="w-full border-collapse text-left font-mono text-xs tabular-nums">
          <thead className="sticky top-0 z-10 bg-card border-b border-border text-xs text-muted-foreground">
            <tr>
              <th className="py-2 px-3 w-16 text-center">Status</th>
              <th className="py-2 px-2.5 w-16">Método</th>
              <th className="py-2 px-3">Rota</th>
              <th className="py-2 px-2.5 w-28 hidden lg:table-cell">Serviço</th>
              <th className="py-2 px-3 w-36">Duração</th>
              <th className="py-2 px-2.5 w-16 text-center hidden md:table-cell">Spans</th>
              <th className="py-2 px-3 w-24 text-right">Horário</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {traces.map((trace) => (
              <tr
                key={trace.traceId}
                aria-selected={trace.traceId === selectedTraceId}
                onClick={() => onSelectTrace(trace.traceId)}
                className={`transition-colors cursor-pointer ${
                  trace.traceId === selectedTraceId
                    ? 'bg-primary/15 hover:bg-primary/20'
                    : trace.hasError
                    ? 'bg-danger/10 hover:bg-danger/15'
                    : 'hover:bg-muted/40'
                }`}
              >
                <td className="py-1.5 px-3 text-center">
                  <span
                    className={`inline-block px-1.5 py-0.5 rounded border text-2xs font-bold ${getStatusBadgeClass(
                      trace.httpStatusCode,
                      trace.hasError
                    )}`}
                  >
                    {trace.httpStatusCode || (trace.hasError ? 'Erro' : 'OK')}
                  </span>
                </td>
                <td className="py-1.5 px-2.5">
                  <span
                    className={`inline-block px-1.5 py-0.5 rounded border text-2xs font-bold ${getMethodBadgeClass(trace.httpMethod)}`}
                  >
                    {trace.httpMethod || 'HTTP'}
                  </span>
                </td>
                <td className="py-1.5 px-3 max-w-xs sm:max-w-md">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-foreground truncate" title={trace.httpRoute || trace.rootSpanName}>
                      {trace.httpRoute || trace.rootSpanName}
                    </span>
                    {trace.hasDatabaseQuery && (
                      <span className="px-1 rounded bg-info/10 text-info text-2xs font-bold shrink-0" title="Consulta o banco">
                        SQL
                      </span>
                    )}
                  </div>
                </td>
                <td className="py-1.5 px-2.5 text-muted-foreground truncate hidden lg:table-cell text-2xs">{trace.serviceName}</td>
                <td className="py-1.5 px-3">
                  <div className="flex flex-col gap-0.5">
                    <span className={`text-2xs font-semibold leading-none ${latencyTextClass(trace.durationMs)}`}>
                      {formatDuration(trace.durationMs)}
                    </span>
                    <div className="w-full h-1 bg-muted rounded-full overflow-hidden">
                      <div
                        style={{ width: `${Math.max(2, (trace.durationMs / maxDuration) * 100)}%` }}
                        className={`h-full rounded-full ${BAR_CLASS[latencySeverity(trace.durationMs)]}`}
                      />
                    </div>
                  </div>
                </td>
                <td className="py-1.5 px-2.5 text-center text-muted-foreground hidden md:table-cell text-2xs">{trace.spanCount}</td>
                <td className="py-1.5 px-3 text-right text-muted-foreground text-2xs">
                  {new Date(trace.startTimeUnixMs).toLocaleTimeString('pt-BR')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {hiddenCount > 0 && (
        <p className="px-3 py-3 text-center text-xs text-muted-foreground">
          A tabela mostra os {traces.length} primeiros. Use os filtros para chegar aos outros {hiddenCount}.
        </p>
      )}
    </section>
  );
};
