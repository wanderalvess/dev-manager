import { ipcMain } from 'electron';
import type { IpcContext } from '../ipcContext';

/** Envio das métricas de uso: API do Portal e JSON compartilhado (issue #14). Canais: usage-report:* */
export function registerUsageReportHandlers(ctx: IpcContext): void {
  const { usageReportService } = ctx;

  ipcMain.handle('usage-report:get-status', async () => usageReportService.getStatus());
  ipcMain.handle('usage-report:get-export', async () => usageReportService.getExport());
  ipcMain.handle('usage-report:send-now', async () => usageReportService.sendToPortal());
  ipcMain.handle('usage-report:write-shared', async () => usageReportService.writeSharedFile());
}
