import fs from 'fs';
import os from 'os';
import path from 'path';
import { dialog, ipcMain, shell, type OpenDialogOptions } from 'electron';
import { WINTHOR_DESKTOP_DIR, type LocalDesktopInspect } from '../../../shared/localWinthorDesktop';
import { LocalDesktopInstallService } from '../../services/winthor/LocalDesktopInstallService';
import { readDesktopStatus } from '../../services/winthor/desktopStatus';
import { safeSend } from '../../utils/ipcSend';
import type { IpcContext } from '../ipcContext';

const PROD_DIR = path.join(WINTHOR_DESKTOP_DIR, 'Prod');

/** Instalação do WinThor desktop em C:\Winthor (winthor-desktop:*). Os caminhos só entram por janela do Windows. */
export function registerLocalDesktopHandlers(ctx: IpcContext): void {
  const { mainWindow, configService } = ctx;
  const service = new LocalDesktopInstallService();

  const inspect = async (): Promise<LocalDesktopInspect> => {
    if (process.platform !== 'win32') return { success: false, error: 'O WinThor desktop só existe no Windows.' };
    try {
      return { success: true, status: await readDesktopStatus(configService.getSettings()), machine: os.hostname(), ...service.info() };
    } catch (err) {
      return { success: false, error: `Não consegui conferir o WinThor desta máquina: ${(err as Error).message}` };
    }
  };

  const pick = async (options: OpenDialogOptions, use: (file: string) => Promise<{ success: boolean; error?: string }> | { success: boolean; error?: string }): Promise<LocalDesktopInspect> => {
    const picked = await dialog.showOpenDialog(mainWindow, options);
    if (picked.canceled || !picked.filePaths[0]) return inspect();
    const used = await use(picked.filePaths[0]);
    return used.success ? inspect() : { ...(await inspect()), success: false, error: used.error };
  };

  ipcMain.handle('winthor-desktop:inspect', inspect);
  ipcMain.handle('winthor-desktop:pick-source', (_, kind: 'zip' | 'folder') =>
    pick(
      kind === 'zip'
        ? { title: 'Escolha o zip da pasta do WinThor', properties: ['openFile'], filters: [{ name: 'Zip', extensions: ['zip'] }] }
        : { title: 'Escolha a pasta Winthor compartilhada', properties: ['openDirectory'] },
      (file) => service.setSource(file)
    )
  );
  ipcMain.handle('winthor-desktop:pick-ini', () =>
    pick({ title: 'Escolha o Winthor.ini', properties: ['openFile'], filters: [{ name: 'Winthor.ini', extensions: ['ini'] }] }, (file) => service.setIni(file))
  );
  ipcMain.handle('winthor-desktop:plan', (_, includeRoutines: boolean) => service.plan(includeRoutines === true));
  ipcMain.handle('winthor-desktop:cancel', () => service.cancel());
  ipcMain.handle('winthor-desktop:install', async (_, includeRoutines: boolean) => {
    const result = await service.install(includeRoutines === true, (p) => safeSend(mainWindow, 'winthor-desktop:progress', p));
    const { appPath } = configService.getSettings();
    // Só preenche: quem já trabalha com outra pasta de rotinas continua nela
    if (!result.success || (appPath && fs.existsSync(appPath))) return result;
    configService.saveSettings({ appPath: PROD_DIR });
    return { ...result, appPathSet: true };
  });
  ipcMain.handle('winthor-desktop:open-menu', async () => {
    const error = await shell.openPath(path.join(PROD_DIR, 'PCINF000.EXE'));
    return error ? { success: false, error } : { success: true };
  });
}
