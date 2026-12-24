import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ApmDashboardView } from '../components/ApmDashboardView';
import { ApmHeader } from '../components/apm/ApmHeader';
import { ApmSetupModal } from '../components/apm/ApmSetupModal';
import { ApmTraceDetails } from '../components/apm/ApmTraceDetails';
import { ApmTraceFilters } from '../components/apm/ApmTraceFilters';
import { ApmTraceList } from '../components/apm/ApmTraceList';
import { ApmDashboardStandby } from '../components/apm/dashboard/ApmDashboardStandby';
import type { ApmViewMode, DetailTab } from '../components/apm/apmTypes';
import { showToast } from '../components/ToastHost';
import { LoadState } from '../components/ui/LoadState';
import type { TraceSpan } from '../../../shared/types';
import { DEFAULT_APM_OTLP_PORT } from '../../../shared/types';
import { useCopyToClipboard } from '../hooks/useCopyToClipboard';
import { usePageRefresh } from '../hooks/app/usePageRefresh';
import { useApmReceiverSettings } from '../hooks/apm/useApmReceiverSettings';
import { useApmTraceController } from '../hooks/apm/useApmTraceController';
import { useApmTraceKeys } from '../hooks/apm/useApmTraceKeys';
import { getAppPage } from '../utils/appPages';
import {
  buildApmSetupSnippets,
  computeLatencySpectrum,
  computeTimeBudget,
  filterTraces,
  type FilterPreset,
  type LatencyBracket,
  type SpanTierCategory,
  type TraceSortOrder
} from '../utils/apmUiUtils';

/** Linhas desenhadas na tabela; a contagem e os filtros valem para todos os traces em memória. */
const MAX_TABLE_ROWS = 250;

interface ApmPageProps {
  isActive?: boolean;
  onNavigateToDatabase?: () => void;
}

export const ApmPage: React.FC<ApmPageProps> = ({ isActive = true, onNavigateToDatabase }) => {
  const [viewMode, setViewMode] = useState<ApmViewMode>('dashboard');
  const [activePreset, setActivePreset] = useState<FilterPreset>('ALL');
  const [latencyBracket, setLatencyBracket] = useState<LatencyBracket>('ALL');
  const [selectedService, setSelectedService] = useState('ALL');
  const [searchText, setSearchText] = useState('');
  const [sortOrder, setSortOrder] = useState<TraceSortOrder>('time');
  const [detailTab, setDetailTab] = useState<DetailTab>('waterfall');
  const [isDetailExpanded, setIsDetailExpanded] = useState(false);
  const [waterfallTierFilter, setWaterfallTierFilter] = useState<SpanTierCategory | 'ALL'>('ALL');
  const [isSetupModalOpen, setIsSetupModalOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const { copy: copyToClipboard, copiedKey: copyFeedback } = useCopyToClipboard(2000);

  const controller = useApmTraceController({ isActive, selectedService });
  usePageRefresh('apm', controller.refreshData);
  const settings = useApmReceiverSettings({ isActive, onRefresh: controller.refreshData });
  const {
    overview, rawTraces, totalTraces, loadError, refreshData, selectedTraceId, traceDetails, selectedSpanId, openTrace, closeTrace
  } = controller;

  // As contagens por faixa consideram os outros filtros, para bater com a lista que o clique abre
  const tracesBeforeBand = useMemo(
    () => filterTraces(rawTraces, { searchText, preset: activePreset, selectedService, sortOrder }),
    [rawTraces, searchText, activePreset, selectedService, sortOrder]
  );
  const latencySpectrum = useMemo(() => computeLatencySpectrum(tracesBeforeBand), [tracesBeforeBand]);
  const displayedTraces = useMemo(() => filterTraces(tracesBeforeBand, { latencyBracket }), [tracesBeforeBand, latencyBracket]);
  const tableTraces = useMemo(() => displayedTraces.slice(0, MAX_TABLE_ROWS), [displayedTraces]);
  const serviceOptions = useMemo(() => {
    const services = new Set(rawTraces.map((trace) => trace.serviceName).filter(Boolean));
    if (selectedService !== 'ALL') services.add(selectedService);
    return Array.from(services).sort();
  }, [rawTraces, selectedService]);

  const timeBudget = useMemo(() => computeTimeBudget(traceDetails), [traceDetails]);
  const activeSpan = useMemo<TraceSpan | null>(() => {
    if (!traceDetails?.spans) return null;
    const selected = traceDetails.spans.find((span) => span.spanId === selectedSpanId);
    return selected || traceDetails.rootTree[0]?.span || traceDetails.spans[0] || null;
  }, [traceDetails, selectedSpanId]);
  const errorSpans = useMemo(() => {
    const withError = (traceDetails?.spans ?? []).filter(
      (span) => span.statusCode === 'ERROR' || !!span.statusMessage || !!span.exception
    );
    return withError.sort((left, right) => Number(!!right.exception) - Number(!!left.exception));
  }, [traceDetails]);
  const hasSqlTab = !!traceDetails?.spans.some((span) => !!span.dbStatement);
  const hasErrorTab = !!traceDetails?.summary.hasError || errorSpans.length > 0;
  const visibleDetailTab: DetailTab =
    (detailTab === 'sql' && !hasSqlTab) || (detailTab === 'error' && !hasErrorTab) ? 'waterfall' : detailTab;

  const receiverPort = overview?.receiverStatus.port || DEFAULT_APM_OTLP_PORT;
  const setupSnippets = useMemo(() => buildApmSetupSnippets(receiverPort, settings.serviceName), [receiverPort, settings.serviceName]);
  const openSetupModal = useCallback(() => setIsSetupModalOpen(true), []);

  useApmTraceKeys({
    enabled: isActive && viewMode === 'traces',
    searchInputRef,
    traces: tableTraces,
    selectedTraceId,
    openTrace,
    closeTrace
  });

  /** O serviço fica: ele vale para as duas visões e está à vista no cabeçalho. */
  const clearListFilters = () => {
    setSearchText('');
    setActivePreset('ALL');
    setLatencyBracket('ALL');
  };

  const openInDatabase = async (statement: string) => {
    if (!(await copyToClipboard(statement, statement))) return;
    showToast(`SQL copiado. Cole em ${getAppPage('database')?.label}.`, 'success');
    onNavigateToDatabase?.();
  };
  const onOpenInDatabase = onNavigateToDatabase ? (statement: string) => void openInDatabase(statement) : undefined;

  return (
    <div className="h-full w-full flex flex-col gap-3 px-4 py-3 md:px-5 md:py-4">
      <ApmHeader
        overview={overview}
        receiverPort={receiverPort}
        totalTraces={totalTraces}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        selectedService={selectedService}
        onServiceChange={setSelectedService}
        serviceOptions={serviceOptions}
        isUpdating={controller.isUpdating}
        onToggleUpdating={() => controller.setIsUpdating((previous) => !previous)}
        onClear={() => void controller.clearTraces()}
        onOpenSetup={openSetupModal}
      />

      {overview && loadError && (
        <div role="alert" className="shrink-0 px-3 py-2 rounded-lg bg-danger/10 text-danger text-xs flex items-center justify-between gap-3">
          <span className="min-w-0 break-words">Não foi possível atualizar; os dados abaixo são os últimos lidos. {loadError}</span>
          <button type="button" onClick={() => void refreshData()} className="shrink-0 font-semibold underline cursor-pointer">
            Tentar de novo
          </button>
        </div>
      )}

      {!overview ? (
        <LoadState
          loading={!loadError}
          error={loadError}
          errorTitle="Não foi possível carregar os traces"
          onRetry={() => void refreshData()}
          className="flex-1"
        />
      ) : totalTraces === 0 ? (
        <ApmDashboardStandby
          receiver={overview.receiverStatus}
          setupSnippets={setupSnippets}
          instrumentationEnabled={settings.instrumentationEnabled}
          isSavingInstrumentation={settings.isSavingInstrumentation}
          onEnableInstrumentation={() => void settings.handleToggleInstrumentation(true)}
          copyToClipboard={copyToClipboard}
          copyFeedback={copyFeedback}
          onOpenSetup={openSetupModal}
        />
      ) : viewMode === 'dashboard' ? (
        <ApmDashboardView
          overview={overview}
          onShowAllServices={() => setSelectedService('ALL')}
          onFilterByEndpoint={(route) => {
            clearListFilters();
            setSearchText(route);
            setViewMode('traces');
          }}
          onSelectTrace={(traceId) => {
            clearListFilters();
            openTrace(traceId);
            setViewMode('traces');
          }}
          onOpenInDatabase={onOpenInDatabase}
        />
      ) : (
        <>
          <ApmTraceFilters
            searchInputRef={searchInputRef}
            searchText={searchText}
            setSearchText={setSearchText}
            activePreset={activePreset}
            setActivePreset={setActivePreset}
            latencyBracket={latencyBracket}
            setLatencyBracket={setLatencyBracket}
            sortOrder={sortOrder}
            setSortOrder={setSortOrder}
            resultCount={displayedTraces.length}
            totalCount={totalTraces}
            droppedSpans={overview.receiverStatus.droppedSpans ?? 0}
            latencySpectrum={latencySpectrum}
          />
          <div className="flex-1 min-h-0 flex rounded-xl border border-border bg-card overflow-hidden">
            <ApmTraceList
              traces={tableTraces}
              hiddenCount={displayedTraces.length - tableTraces.length}
              selectedTraceId={selectedTraceId}
              onSelectTrace={controller.selectTrace}
              onResetFilters={() => {
                clearListFilters();
                setSelectedService('ALL');
              }}
            />
            {selectedTraceId && (
              <ApmTraceDetails
                traceId={selectedTraceId}
                state={controller.detailsState}
                error={controller.detailsError}
                onRetry={() => void controller.loadTraceDetails(selectedTraceId)}
                details={traceDetails}
                activeSpan={activeSpan}
                errorSpans={errorSpans}
                timeBudget={timeBudget}
                hasSqlTab={hasSqlTab}
                hasErrorTab={hasErrorTab}
                visibleTab={visibleDetailTab}
                setDetailTab={setDetailTab}
                isExpanded={isDetailExpanded}
                setIsExpanded={setIsDetailExpanded}
                onClose={closeTrace}
                copyToClipboard={copyToClipboard}
                copyFeedback={copyFeedback}
                selectedSpanId={selectedSpanId}
                onSelectSpan={controller.setSelectedSpanId}
                waterfallTierFilter={waterfallTierFilter}
                setWaterfallTierFilter={setWaterfallTierFilter}
                onOpenInDatabase={onOpenInDatabase}
              />
            )}
          </div>
        </>
      )}

      <ApmSetupModal
        isOpen={isSetupModalOpen}
        overview={overview}
        receiverPort={receiverPort}
        instrumentationEnabled={settings.instrumentationEnabled}
        isSavingInstrumentation={settings.isSavingInstrumentation}
        onToggleInstrumentation={settings.handleToggleInstrumentation}
        onApplyReceiverPort={settings.handleApplyReceiverPort}
        isChangingPort={settings.isChangingPort}
        serviceName={settings.serviceName}
        onApplyServiceName={settings.handleApplyServiceName}
        isSavingServiceName={settings.isSavingServiceName}
        setupSnippets={setupSnippets}
        copyToClipboard={copyToClipboard}
        copyFeedback={copyFeedback}
        onClose={() => setIsSetupModalOpen(false)}
      />
    </div>
  );
};
