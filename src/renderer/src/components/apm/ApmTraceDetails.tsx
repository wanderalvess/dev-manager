import React from 'react';
import { AlertCircle, Check, Code2, Copy, Database, Layers, Maximize2, Minimize2, SearchX, X, type LucideIcon } from 'lucide-react';
import type { TraceDetails, TraceSpan } from '../../../../shared/types';
import type { TraceDetailsState } from '../../hooks/apm/useApmTraceController';
import type { SpanTierCategory, TimeBudgetData } from '../../utils/apmUiUtils';
import { formatDuration, getMethodBadgeClass, getStatusBadgeClass, latencyTextClass } from '../../utils/apmUiUtils';
import { IconButton } from '../ui/IconButton';
import { EmptyState, LoadState } from '../ui/LoadState';
import { ApmErrorSpans } from './ApmErrorSpans';
import { ApmSpanAttributes } from './ApmSpanAttributes';
import { ApmSqlSpans } from './ApmSqlSpans';
import { ApmTimeBudgetPanel } from './ApmTimeBudgetPanel';
import { ApmTraceWaterfall } from './ApmTraceWaterfall';
import type { DetailTab } from './apmTypes';

export interface ApmTraceDetailsProps {
  traceId: string;
  state: TraceDetailsState;
  error: string | null;
  onRetry: () => void;
  details: TraceDetails | null;
  activeSpan: TraceSpan | null;
  errorSpans: TraceSpan[];
  timeBudget: TimeBudgetData | null;
  hasSqlTab: boolean;
  hasErrorTab: boolean;
  visibleTab: DetailTab;
  setDetailTab: (tab: DetailTab) => void;
  isExpanded: boolean;
  setIsExpanded: React.Dispatch<React.SetStateAction<boolean>>;
  onClose: () => void;
  copyToClipboard: (text: string, key: string) => void;
  copyFeedback: string | null;
  selectedSpanId: string | null;
  onSelectSpan: (spanId: string) => void;
  waterfallTierFilter: SpanTierCategory | 'ALL';
  setWaterfallTierFilter: React.Dispatch<React.SetStateAction<SpanTierCategory | 'ALL'>>;
  onOpenInDatabase?: (statement: string) => void;
}

export const ApmTraceDetails: React.FC<ApmTraceDetailsProps> = ({
  traceId, state, error, onRetry, details, activeSpan, errorSpans, timeBudget, hasSqlTab, hasErrorTab, visibleTab,
  setDetailTab, isExpanded, setIsExpanded, onClose, copyToClipboard, copyFeedback, selectedSpanId, onSelectSpan,
  waterfallTierFilter, setWaterfallTierFilter, onOpenInDatabase
}) => {
  const summary = details?.summary;
  const tabs: { id: DetailTab; label: string; icon: LucideIcon; visible: boolean }[] = [
    { id: 'waterfall', label: 'Cascata', icon: Layers, visible: true },
    { id: 'attributes', label: 'Atributos', icon: Code2, visible: true },
    { id: 'sql', label: 'SQL', icon: Database, visible: hasSqlTab },
    { id: 'error', label: 'Erro', icon: AlertCircle, visible: hasErrorTab }
  ];

  return (
    <aside
      aria-label="Detalhes do trace"
      className={
        isExpanded
          ? 'fixed inset-3 z-50 rounded-xl border border-border bg-card shadow-lg overflow-hidden flex flex-col animate-in zoom-in-95 duration-200'
          : 'w-[44%] h-full flex flex-col bg-card border-l border-border overflow-hidden animate-in slide-in-from-right duration-200'
      }
    >
      <div className="px-3.5 py-2.5 border-b border-border flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {summary && (
            <span className={`px-1.5 py-0.5 rounded border text-2xs font-bold ${getMethodBadgeClass(summary.httpMethod)}`}>
              {summary.httpMethod || 'HTTP'}
            </span>
          )}
          <span className="font-mono text-xs font-bold text-foreground truncate">
            {summary ? summary.httpRoute || summary.rootSpanName : traceId}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <IconButton
            size="sm"
            label="Copiar o ID do trace"
            icon={copyFeedback === 'traceId' ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
            onClick={() => copyToClipboard(traceId, 'traceId')}
          />
          <IconButton
            size="sm"
            label={isExpanded ? 'Voltar ao painel lateral' : 'Expandir'}
            icon={isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            onClick={() => setIsExpanded((previous) => !previous)}
          />
          <IconButton size="sm" label="Fechar detalhes" title="Fechar (Esc)" icon={<X className="w-3.5 h-3.5" />} onClick={onClose} />
        </div>
      </div>
      <LoadState
        loading={state === 'loading'}
        loadingLabel="Carregando o trace…"
        error={state === 'error' ? error || 'Sem resposta do receptor.' : null}
        errorTitle="Não foi possível abrir o trace"
        onRetry={onRetry}
        isEmpty={!details}
        className="flex-1"
        empty={
          <EmptyState
            icon={SearchX}
            title="Este trace não está mais em memória"
            description="Os traces mais antigos saem quando o limite é atingido."
            className="flex-1"
          />
        }
      >
        {details && summary && (
          <>
            <div className="px-3.5 py-1.5 border-b border-border flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-muted-foreground shrink-0 tabular-nums">
              <span className={`px-1.5 rounded border font-bold ${getStatusBadgeClass(summary.httpStatusCode, summary.hasError)}`}>
                {summary.httpStatusCode || (summary.hasError ? 'Erro' : 'OK')}
              </span>
              <strong className={latencyTextClass(summary.durationMs)}>{formatDuration(summary.durationMs)}</strong>
              <span className="truncate">{summary.serviceName}</span>
              <span className="ml-auto">
                {details.spans.length} {details.spans.length === 1 ? 'span' : 'spans'}
              </span>
            </div>
            {timeBudget && (
              <ApmTimeBudgetPanel
                timeBudget={timeBudget}
                hasSqlTab={hasSqlTab}
                tierFilter={waterfallTierFilter}
                onSelectTab={setDetailTab}
                onToggleTier={(tier) => {
                  setDetailTab('waterfall');
                  setWaterfallTierFilter((previous) => (previous === tier ? 'ALL' : tier));
                }}
              />
            )}
            <div role="tablist" aria-label="Partes do trace" className="h-9 px-3 border-b border-border flex items-center gap-1 shrink-0">
              {tabs
                .filter((tab) => tab.visible)
                .map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={visibleTab === id}
                    onClick={() => setDetailTab(id)}
                    className={`h-full px-2.5 text-xs border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
                      visibleTab === id
                        ? 'border-primary text-foreground font-semibold'
                        : 'border-transparent text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Icon className="w-3 h-3" aria-hidden="true" />
                    {label}
                  </button>
                ))}
            </div>
            <div className="flex-1 overflow-auto p-3">
              {visibleTab === 'waterfall' && (
                <ApmTraceWaterfall
                  details={details}
                  activeSpan={activeSpan}
                  selectedSpanId={selectedSpanId}
                  onSelectSpan={onSelectSpan}
                  tierFilter={waterfallTierFilter}
                  copyToClipboard={copyToClipboard}
                  copyFeedback={copyFeedback}
                  onOpenInDatabase={onOpenInDatabase}
                  onSelectTab={setDetailTab}
                />
              )}
              {visibleTab === 'attributes' && <ApmSpanAttributes span={activeSpan} />}
              {visibleTab === 'sql' && (
                <ApmSqlSpans
                  spans={details.spans}
                  copyToClipboard={copyToClipboard}
                  copyFeedback={copyFeedback}
                  onOpenInDatabase={onOpenInDatabase}
                />
              )}
              {visibleTab === 'error' && (
                <ApmErrorSpans spans={errorSpans} copyToClipboard={copyToClipboard} copyFeedback={copyFeedback} />
              )}
            </div>
          </>
        )}
      </LoadState>
    </aside>
  );
};
