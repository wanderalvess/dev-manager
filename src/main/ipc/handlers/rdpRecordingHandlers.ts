import { desktopCapturer, ipcMain, screen, shell } from 'electron';
import fs from 'fs';
import path from 'path';
import { recordingFileBase } from '../../utils/rdpRecordingName';
import { videoExtensionOf } from '../../services/evidence/evidenceUtils';
import type { IpcContext } from '../ipcContext';

const toBuffer = (data: unknown): Buffer => {
  if (data instanceof ArrayBuffer) return Buffer.from(data);
  if (ArrayBuffer.isView(data)) return Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  throw new Error('Dados inválidos.');
};

/**
 * Gravação da tela durante uma sessão RDP. A sessão é uma janela do Windows sobre a página, então gravar a janela do Hub
 * não pegaria a imagem dela: grava-se o monitor em que o Hub está. O vídeo é gravado pelo renderer (MediaRecorder, como
 * em Evidências) e chega aqui só para ir à pasta de gravações. Canais: rdp:recording-*
 */
export function registerRdpRecordingHandlers(ctx: IpcContext): void {
  const dir = path.join(path.dirname(ctx.configService.getConfigFilePath()), 'gravacoes-rdp');

  ipcMain.handle('rdp:recording-source', async (): Promise<string | null> => {
    if (ctx.mainWindow.isDestroyed()) return null;
    const display = screen.getDisplayMatching(ctx.mainWindow.getBounds());
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
    return (sources.find((s) => s.display_id === String(display.id)) ?? sources[0])?.id ?? null;
  });

  ipcMain.handle('rdp:recording-save', (_, data: unknown, name: unknown): string => {
    const buffer = toBuffer(data);
    if (!buffer.length) throw new Error('Gravação vazia.');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${recordingFileBase(name, new Date())}.${videoExtensionOf(buffer)}`);
    fs.writeFileSync(file, buffer);
    return file;
  });

  ipcMain.handle('rdp:recording-open-folder', async (): Promise<boolean> => {
    fs.mkdirSync(dir, { recursive: true });
    return (await shell.openPath(dir)) === '';
  });
}
