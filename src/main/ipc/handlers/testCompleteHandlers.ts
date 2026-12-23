import { dialog, ipcMain } from 'electron';
import { TestCompleteLogService } from '../../services/testcomplete/TestCompleteLogService';
import { safeSend } from '../../utils/ipcSend';
import type { IpcContext } from '../ipcContext';

const asPaths = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && item !== '') : [];

/** Logs do TestComplete. Canais: testcomplete:* */
export function registerTestCompleteHandlers({ mainWindow }: IpcContext): void {
  const service = new TestCompleteLogService();

  ipcMain.handle('testcomplete:choose-files', async () => {
    const picked = await dialog.showOpenDialog(mainWindow, {
      title: 'Escolher logs do TestComplete',
      filters: [{ name: 'Log do TestComplete (*.mht)', extensions: ['mht', 'mhtml'] }],
      properties: ['openFile', 'multiSelections']
    });
    return picked.canceled ? [] : picked.filePaths;
  });
  // null = a pessoa desistiu; lista vazia = a pasta não tem nenhum .mht, e a tela avisa.
  ipcMain.handle('testcomplete:choose-folder', async () => {
    const picked = await dialog.showOpenDialog(mainWindow, { title: 'Escolher a pasta dos logs', properties: ['openDirectory'] });
    return picked.canceled ? null : service.expandPaths(picked.filePaths);
  });
  ipcMain.handle('testcomplete:expand-paths', (_, paths: unknown) => service.expandPaths(asPaths(paths)));
  ipcMain.handle('testcomplete:inspect', (_, filePath: unknown) =>
    service.inspect(String(filePath ?? ''), (progress) => safeSend(mainWindow, 'testcomplete:progress', progress))
  );
  ipcMain.handle('testcomplete:analyze', (_, filePaths: unknown) => service.analyze(asPaths(filePaths)));
}
