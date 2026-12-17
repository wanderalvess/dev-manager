import { ipcMain } from 'electron';
import type { IpcContext } from '../ipcContext';
import type { FeedbackState } from '../../../shared/types';

/** Feedback e depoimentos dentro do app (issue #16). Canais: feedback:* */
export function registerFeedbackHandlers(ctx: IpcContext): void {
  const { feedbackService } = ctx;

  ipcMain.handle('feedback:get-state', async (): Promise<FeedbackState> => ({
    entries: feedbackService.list(),
    webhookName: feedbackService.getWebhookName()
  }));

  ipcMain.handle('feedback:submit', async (_, input: unknown) => feedbackService.submit(input));

  ipcMain.handle('feedback:remove', async (_, id: string) => feedbackService.remove(String(id)));

  ipcMain.handle('feedback:clear', async () => {
    feedbackService.clear();
  });

  ipcMain.handle('feedback:should-ask', async () => feedbackService.shouldAsk());

  ipcMain.handle('feedback:dismiss-prompt', async () => {
    feedbackService.dismissPrompt();
  });
}
