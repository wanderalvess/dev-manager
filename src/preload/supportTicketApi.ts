import { ipcRenderer } from 'electron';
import type { SupportTicketInput, SupportTicketResult, SupportTicketState } from '../shared/supportTicket';

/** Chamados enviados a quem mantém o Hub. Canais support-ticket:* */
export const supportTicketApi = {
  getSupportTicketState: (): Promise<SupportTicketState> => ipcRenderer.invoke('support-ticket:get-state'),
  submitSupportTicket: (input: SupportTicketInput, moduleLabel: string): Promise<SupportTicketResult> =>
    ipcRenderer.invoke('support-ticket:submit', input, moduleLabel)
};
