import { ipcMain } from 'electron';
import type { TerminalServer } from '../../../shared/types';
import { TerminalServerService } from '../../services/TerminalServerService';
import type { IpcContext } from '../ipcContext';

/** Servidores de Terminal Server (RDP) em grupos, com login salvo. Canais: rdp:* */
export function registerTerminalServersHandlers(ctx: IpcContext): void {
  const service = new TerminalServerService(ctx.configService);

  ipcMain.handle('rdp:get-state', async () => service.getState());
  ipcMain.handle('rdp:save-server', async (_, server: Partial<TerminalServer>) => service.saveServer(server ?? {}));
  ipcMain.handle('rdp:delete-server', async (_, id: string) => service.deleteServer(String(id ?? '')));
  ipcMain.handle('rdp:save-group', async (_, group: { id?: string; name: string }) => service.saveGroup(group ?? { name: '' }));
  ipcMain.handle('rdp:delete-group', async (_, id: string) => service.deleteGroup(String(id ?? '')));
  ipcMain.handle('rdp:connect', async (_, id: string) => service.connect(String(id ?? '')));
}
