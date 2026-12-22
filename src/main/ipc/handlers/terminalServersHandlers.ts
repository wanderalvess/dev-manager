import { dialog, ipcMain } from 'electron';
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

  const RDP_FILTER = [{ name: 'Conexão de Área de Trabalho Remota', extensions: ['rdp'] }];
  // Os caminhos vêm só dos diálogos do sistema, nunca da tela
  ipcMain.handle('rdp:import-file', async () => {
    const picked = await dialog.showOpenDialog(ctx.mainWindow, { title: 'Importar arquivo .rdp', properties: ['openFile'], filters: RDP_FILTER });
    if (picked.canceled || !picked.filePaths[0]) return { success: false, canceled: true };
    return service.importRdpFile(picked.filePaths[0]);
  });
  ipcMain.handle('rdp:export-file', async (_, id: string) => {
    const name = service.rdpFileName(String(id ?? ''));
    if (!name) return { success: false, error: 'Servidor não encontrado.' };
    const picked = await dialog.showSaveDialog(ctx.mainWindow, { title: 'Exportar arquivo .rdp', defaultPath: name, filters: RDP_FILTER });
    if (picked.canceled || !picked.filePath) return { success: false, canceled: true };
    return service.exportRdpFile(String(id), picked.filePath);
  });
}
