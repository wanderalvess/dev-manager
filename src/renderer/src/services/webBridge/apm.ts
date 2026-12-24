import type {
  TraceSummary,
  TraceDetails,
  ApmFilter,
  ApmReceiverStatus,
  ApmReceiverPortChangeResult,
  ObservabilityOverview,
  ServiceMetricsSummary
} from '../../../../shared/types';
import type { ElectronAPI } from '../../../../preload/index';
import type { BridgeDeps } from './core';

/** Adaptador web (REST/WebSocket) dos canais: APM & Observabilidade (OpenTelemetry / SigNoz). */
export function createApmApi({ apiFetch, wsManager }: BridgeDeps) {
  return {
    // APM & Observabilidade (OpenTelemetry / SigNoz)
    getApmOverview: async (filter?: ApmFilter): Promise<ObservabilityOverview> => {
      const query = filter?.serviceName ? `?serviceName=${encodeURIComponent(filter.serviceName)}` : '';
      return apiFetch<ObservabilityOverview>(`/api/apm/overview${query}`);
    },
    getApmTraces: async (filter?: ApmFilter): Promise<TraceSummary[]> => {
      return apiFetch<TraceSummary[]>('/api/apm/traces', {
        method: 'POST',
        body: JSON.stringify(filter || {})
      });
    },
    getApmTraceDetails: async (traceId: string): Promise<TraceDetails | null> => {
      try {
        return await apiFetch<TraceDetails>(`/api/apm/traces/${encodeURIComponent(traceId)}`);
      } catch (err) {
        // 404 do servidor: o trace já saiu da memória, igual ao null do app desktop
        if ((err as Error)?.message === 'Trace não encontrado') return null;
        throw err;
      }
    },
    getApmServices: async (): Promise<ServiceMetricsSummary[]> => {
      try {
        return await apiFetch<ServiceMetricsSummary[]>('/api/apm/services');
      } catch {
        return [];
      }
    },
    getApmReceiverStatus: async (): Promise<ApmReceiverStatus> => {
      try {
        return await apiFetch<ApmReceiverStatus>('/api/apm/receiver-status');
      } catch (err: any) {
        return {
          listening: false,
          port: 4318,
          error: err.message,
          totalIngestedSpans: 0,
          totalIngestedTraces: 0,
          bufferSize: 0,
          maxBufferSize: 5000
        };
      }
    },
    clearApmTraces: async (): Promise<{ success: boolean }> => {
      try {
        return await apiFetch<{ success: boolean }>('/api/apm/traces', { method: 'DELETE' });
      } catch {
        return { success: false };
      }
    },
    changeApmReceiverPort: async (port: number): Promise<ApmReceiverPortChangeResult> => {
      return apiFetch<ApmReceiverPortChangeResult>('/api/apm/receiver-port', {
        method: 'POST',
        body: JSON.stringify({ port })
      });
    },
    onApmNewTrace: (callback: (trace: TraceSummary) => void) => {
      return wsManager.subscribe('apm:new-trace', callback);
    }
  } satisfies Partial<ElectronAPI>;
}
