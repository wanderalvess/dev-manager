import { ipcMain } from 'electron';
import type { SupportTicketState } from '../../../shared/supportTicket';
import { readGitAuthor } from '../../utils/gitAuthor';
import type { IpcContext } from '../ipcContext';

/** Chamados enviados a quem mantém o Hub. Canais: support-ticket:* */
export function registerSupportTicketHandlers(ctx: IpcContext): void {
  const { supportTicketService } = ctx;
  ipcMain.handle('support-ticket:get-state', async (): Promise<SupportTicketState> => ({
    ...supportTicketService.getState(),
    suggestedAuthor: await readGitAuthor()
  }));
  ipcMain.handle('support-ticket:submit', async (_, input: unknown, moduleLabel: unknown) => supportTicketService.submit(input, moduleLabel));
}
