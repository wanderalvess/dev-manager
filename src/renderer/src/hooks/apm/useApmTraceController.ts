import { useCallback, useEffect, useRef, useState } from 'react';
import type { ApmReceiverStatus, ObservabilityOverview, TraceDetails, TraceSummary } from '../../../../shared/types';
import { api } from '../../services/apiBridge';
import { showToast } from '../../components/ToastHost';
import { requestConfirm } from '../../components/ui/confirmService';
import { mergeLiveTraces, shouldReloadTraceList } from '../../utils/apmUiUtils';

const LIVE_TRACE_FLUSH_MS = 400;
/** Igual ao teto de traces em memória: a lista vem inteira e os filtros rodam aqui, então as contagens batem. */
const TRACE_FETCH_LIMIT = 5000;

export type TraceDetailsState = 'loading' | 'ready' | 'missing' | 'error';

const messageOf = (err: unknown) => (err as Error)?.message || String(err);

export function useApmTraceController({ isActive, selectedService }: { isActive: boolean; selectedService: string }) {
  const [overview, setOverview] = useState<ObservabilityOverview | null>(null);
  const [rawTraces, setRawTraces] = useState<TraceSummary[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedTraceId, setSelectedTraceId] = useState<string | null>(null);
  const [traceDetails, setTraceDetails] = useState<TraceDetails | null>(null);
  const [detailsState, setDetailsState] = useState<TraceDetailsState>('loading');
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [selectedSpanId, setSelectedSpanId] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(true);
  const selectedTraceIdRef = useRef<string | null>(null);
  const refreshIdRef = useRef(0);
  const isRefreshingRef = useRef(false);
  const lastListRef = useRef<{ status: ApmReceiverStatus; at: number } | null>(null);

  const refresh = useCallback(async (reloadList: boolean) => {
    if (!api?.getApmOverview || !api?.getApmTraces) return;
    // A leitura periódica espera a anterior: se cada uma descartasse a de antes, numa máquina lenta nada chegaria à tela
    if (!reloadList && isRefreshingRef.current) return;
    const refreshId = ++refreshIdRef.current;
    isRefreshingRef.current = true;
    try {
      const nextOverview = await api.getApmOverview({ serviceName: selectedService !== 'ALL' ? selectedService : undefined });
      if (refreshId !== refreshIdRef.current) return;
      setOverview(nextOverview);
      const reading = { status: nextOverview.receiverStatus, at: Date.now() };
      if (reloadList || shouldReloadTraceList(lastListRef.current, reading, Boolean(api.onApmNewTrace))) {
        // Depois do resumo: o que chegar entre os dois muda o contador, e a lista é relida mais adiante
        const traces = await api.getApmTraces({ limit: TRACE_FETCH_LIMIT });
        if (refreshId !== refreshIdRef.current) return;
        setRawTraces(traces);
        lastListRef.current = reading;
      }
      setLoadError(null);
    } catch (err) {
      if (refreshId === refreshIdRef.current) setLoadError(messageOf(err));
    } finally {
      if (refreshId === refreshIdRef.current) isRefreshingRef.current = false;
    }
  }, [selectedService]);
  const refreshData = useCallback(() => refresh(true), [refresh]);

  useEffect(() => {
    if (!isActive) return;
    refreshData();
    if (!isUpdating) return;
    const interval = setInterval(() => void refresh(false), 3000);
    return () => clearInterval(interval);
  }, [isActive, isUpdating, refresh, refreshData]);

  const loadTraceDetails = useCallback(async (traceId: string, options?: { silent?: boolean }) => {
    if (!api?.getApmTraceDetails) return;
    if (!options?.silent) {
      setTraceDetails(null);
      setDetailsState('loading');
    }
    try {
      const details = await api.getApmTraceDetails(traceId);
      if (selectedTraceIdRef.current !== traceId) return;
      setTraceDetails(details);
      setDetailsState(details ? 'ready' : 'missing');
      if (!options?.silent) setSelectedSpanId(details?.rootTree[0]?.span.spanId ?? null);
    } catch (err) {
      // Atualização em segundo plano que falha mantém na tela o que já foi carregado
      if (selectedTraceIdRef.current !== traceId || options?.silent) return;
      setDetailsError(messageOf(err));
      setDetailsState('error');
    }
  }, []);

  const openTrace = useCallback((traceId: string) => {
    selectedTraceIdRef.current = traceId;
    setSelectedTraceId(traceId);
    loadTraceDetails(traceId);
  }, [loadTraceDetails]);

  const closeTrace = useCallback(() => {
    selectedTraceIdRef.current = null;
    setSelectedTraceId(null);
    setTraceDetails(null);
    setSelectedSpanId(null);
  }, []);

  const selectTrace = useCallback((traceId: string) => {
    if (selectedTraceId === traceId) closeTrace();
    else openTrace(traceId);
  }, [selectedTraceId, closeTrace, openTrace]);

  useEffect(() => {
    if (!isActive || !isUpdating || !api?.onApmNewTrace) return;
    const pending = new Map<string, TraceSummary>();
    let flushTimer: ReturnType<typeof setTimeout> | null = null;
    const flush = () => {
      flushTimer = null;
      const batch = Array.from(pending.values());
      pending.clear();
      setRawTraces((previous) => mergeLiveTraces(previous, batch, TRACE_FETCH_LIMIT));
      const openTraceId = selectedTraceIdRef.current;
      if (openTraceId && batch.some((trace) => trace.traceId === openTraceId)) {
        loadTraceDetails(openTraceId, { silent: true });
      }
    };
    const unsubscribe = api.onApmNewTrace((newTrace) => {
      pending.set(newTrace.traceId, newTrace);
      if (!flushTimer) flushTimer = setTimeout(flush, LIVE_TRACE_FLUSH_MS);
    });
    return () => {
      unsubscribe?.();
      if (flushTimer) clearTimeout(flushTimer);
    };
  }, [isActive, isUpdating, loadTraceDetails]);

  // O resumo é lido a cada 3 s e a lista também cresce ao vivo: vale o maior dos dois
  const totalTraces = Math.max(overview?.receiverStatus.bufferSize ?? 0, rawTraces.length);

  const clearTraces = useCallback(async () => {
    if (!api?.clearApmTraces) return;
    const confirmed = await requestConfirm({
      title: totalTraces === 1 ? 'Apagar o trace guardado?' : `Apagar os ${totalTraces} traces guardados?`,
      message: 'Eles saem da memória do Hub, de todos os serviços, e não dá para recuperar. Os próximos continuam chegando.',
      confirmLabel: 'Apagar traces',
      tone: 'danger'
    });
    if (!confirmed) return;
    try {
      const result = await api.clearApmTraces();
      if (!result?.success) throw new Error('o receptor não confirmou');
      setRawTraces([]);
      closeTrace();
      showToast('Traces apagados.', 'success');
      refreshData();
    } catch (err) {
      showToast(`Não foi possível apagar os traces: ${messageOf(err)}`, 'error');
    }
  }, [totalTraces, closeTrace, refreshData]);

  return {
    overview,
    rawTraces,
    totalTraces,
    loadError,
    selectedTraceId,
    traceDetails,
    detailsState,
    detailsError,
    selectedSpanId,
    setSelectedSpanId,
    isUpdating,
    setIsUpdating,
    refreshData,
    loadTraceDetails,
    openTrace,
    closeTrace,
    selectTrace,
    clearTraces
  };
}
