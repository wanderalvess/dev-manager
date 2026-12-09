import type {
  AppSettings,
  UsageDays,
  AiUsagePeriod,
  AiUsageReport,
  UsageSummary,
  UsageSummaryQuery,
  UsageReportStatus,
  UsageReportResult
} from '../../../../shared/types';
import type { ElectronAPI } from '../../../../preload/index';
import type { BridgeDeps } from './core';

/** Adaptador web (REST/WebSocket) dos canais: Configurações. */
export function createSettingsApi({ apiFetch }: BridgeDeps) {
  return {
    // Configurações
    getSettings: async (): Promise<AppSettings> => {
      return apiFetch('/api/settings');
    },

    saveSettings: async (settings: Partial<AppSettings>): Promise<AppSettings> => {
      return apiFetch('/api/settings', {
        method: 'POST',
        body: JSON.stringify(settings)
      });
    },

    exportSettings: async (sanitizePasswords?: boolean): Promise<string> => {
      const data = await apiFetch<{ json: string }>(`/api/settings/export?sanitize=${sanitizePasswords ?? true}`);
      return data.json;
    },

    getUsageSummary: async (query?: UsageSummaryQuery): Promise<UsageSummary> => {
      const params = new URLSearchParams();
      if (query?.from) params.set('from', query.from);
      if (query?.to) params.set('to', query.to);
      const qs = params.toString();
      return apiFetch<UsageSummary>(`/api/usage/summary${qs ? `?${qs}` : ''}`);
    },

    getUsageDays: async (): Promise<UsageDays> => {
      return apiFetch<UsageDays>('/api/usage/days');
    },

    getAiUsage: async (period?: AiUsagePeriod): Promise<AiUsageReport> => {
      return apiFetch<AiUsageReport>(`/api/usage/ai${period ? `?period=${period}` : ''}`);
    },

    getUsageReportStatus: async (): Promise<UsageReportStatus> => apiFetch<UsageReportStatus>('/api/usage/report/status'),

    getUsageReportExport: async (): Promise<{ filename: string; content: string }> =>
      apiFetch<{ filename: string; content: string }>('/api/usage/report/export'),

    sendUsageReportNow: async (): Promise<UsageReportResult> =>
      apiFetch<UsageReportResult>('/api/usage/report/send', { method: 'POST', body: '{}' }),

    writeUsageReportShared: async (): Promise<UsageReportResult> =>
      apiFetch<UsageReportResult>('/api/usage/report/write-shared', { method: 'POST', body: '{}' }),

    clearUsageMetrics: async (): Promise<void> => {
      await apiFetch('/api/usage/clear', { method: 'POST', body: '{}' });
    },

    importSettings: async (jsonString: string): Promise<{ success: boolean; error?: string; settings?: AppSettings; warnings?: string[] }> => {
      return apiFetch('/api/settings/import', {
        method: 'POST',
        body: JSON.stringify({ json: jsonString })
      });
    }
  } satisfies Partial<ElectronAPI>;
}
