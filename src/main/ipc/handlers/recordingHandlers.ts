import { desktopCapturer, ipcMain, screen, shell } from 'electron';
import fs from 'fs';
import path from 'path';
import { customRecordingFolder, saveRecordingFile } from '../../utils/recordingFile';
import type { IpcContext } from '../ipcContext';

const toBuffer = (data: unknown): Buffer => {
  if (data instanceof ArrayBuffer) return Buffer.from(data);
  if (ArrayBuffer.isView(data)) return Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  throw new Error('Dados inválidos.');
};

/**
 * Gravações de tela salvas em pasta (Servidores RDP e Evidências). O vídeo é gravado pelo renderer (MediaRecorder) e
 * chega aqui só para ir ao disco. Canais: recording:*
 */
export function registerRecordingHandlers(ctx: IpcContext): void {
  // O nome da pasta padrão vem da primeira versão, só do RDP; mantido para as gravações antigas continuarem à vista
  const defaultDir = path.join(path.dirname(ctx.configService.getConfigFilePath()), 'gravacoes-rdp');

  // A sessão RDP é uma janela do Windows sobre a página: gravar só a janela do Hub não pegaria a imagem dela
  ipcMain.handle('recording:hub-monitor', async (): Promise<string | null> => {
    if (ctx.mainWindow.isDestroyed()) return null;
    const display = screen.getDisplayMatching(ctx.mainWindow.getBounds());
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
    return (sources.find((s) => s.display_id === String(display.id)) ?? sources[0])?.id ?? null;
  });

  ipcMain.handle('recording:save', (_, data: unknown, name: unknown, folder: unknown) =>
    saveRecordingFile({ data: toBuffer(data), name, folder, defaultDir, now: new Date() })
  );

  ipcMain.handle('recording:open-folder', async (_, folder: unknown): Promise<boolean> => {
    const dir = customRecordingFolder(folder) ?? defaultDir;
    if (dir === defaultDir) fs.mkdirSync(dir, { recursive: true });
    // openPath também executa arquivos: só pasta passa
    if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return false;
    return (await shell.openPath(dir)) === '';
  });
}
