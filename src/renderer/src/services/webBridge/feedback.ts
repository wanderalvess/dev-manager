import type { FeedbackState, FeedbackSubmitResult } from '../../../../shared/types';
import type { ElectronAPI } from '../../../../preload/index';
import type { BridgeDeps } from './core';

/** Adaptador web (REST) dos canais de feedback e depoimentos (issue #16). */
export function createFeedbackApi({ apiFetch }: BridgeDeps) {
  return {
    getFeedbackState: (): Promise<FeedbackState> => apiFetch<FeedbackState>('/api/feedback'),
    submitFeedback: (input: unknown): Promise<FeedbackSubmitResult> =>
      apiFetch<FeedbackSubmitResult>('/api/feedback', { method: 'POST', body: JSON.stringify(input) }),
    removeFeedback: async (id: string): Promise<boolean> =>
      (await apiFetch<{ success: boolean }>(`/api/feedback/${encodeURIComponent(id)}`, { method: 'DELETE' })).success,
    clearFeedback: async (): Promise<void> => {
      await apiFetch('/api/feedback/clear', { method: 'POST', body: '{}' });
    },
    shouldAskFeedback: async (): Promise<boolean> => (await apiFetch<{ shouldAsk: boolean }>('/api/feedback/should-ask')).shouldAsk,
    dismissFeedbackPrompt: async (): Promise<void> => {
      await apiFetch('/api/feedback/dismiss-prompt', { method: 'POST', body: '{}' });
    }
  } satisfies Partial<ElectronAPI>;
}
