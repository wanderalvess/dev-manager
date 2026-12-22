import type { SupportTicketInput, SupportTicketResult, SupportTicketState } from '../../../../shared/supportTicket';
import type { ElectronAPI } from '../../../../preload/index';
import type { BridgeDeps } from './core';

/** Adaptador web (REST) dos chamados enviados a quem mantém o Hub. */
export function createSupportTicketApi({ apiFetch }: BridgeDeps) {
  return {
    getSupportTicketState: (): Promise<SupportTicketState> => apiFetch<SupportTicketState>('/api/support-ticket'),
    submitSupportTicket: (input: SupportTicketInput, moduleLabel: string): Promise<SupportTicketResult> =>
      apiFetch<SupportTicketResult>('/api/support-ticket', { method: 'POST', body: JSON.stringify({ input, moduleLabel }) })
  } satisfies Partial<ElectronAPI>;
}
