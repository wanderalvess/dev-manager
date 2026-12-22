import { app, ipcMain } from 'electron';
import { spawn } from 'child_process';
import path from 'path';
import type { RdpBounds, RdpQuickConnectInput } from '../../../shared/types';
import { RdpSessionService, type RdpHostProcess } from '../../services/RdpSessionService';
import { TerminalServerService } from '../../services/TerminalServerService';
import { ensureRdpHostBinary } from '../../services/rdpHost/rdpHostBinary';
import type { IpcContext } from '../ipcContext';
import { registerRecordingHandlers } from './recordingHandlers';

/** O handle (HWND) da janela do Hub, como texto decimal, para o auxiliar ser "dono" dela. */
function windowHandle(ctx: IpcContext): string | null {
  if (ctx.mainWindow.isDestroyed()) return null;
  const buffer = ctx.mainWindow.getNativeWindowHandle();
  const value = buffer.length >= 8 ? buffer.readBigUInt64LE(0) : BigInt(buffer.readUInt32LE(0));
  return value === 0n ? null : value.toString();
}

function toHostProcess(exe: string, args: string[]): RdpHostProcess {
  const child = spawn(exe, args, { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
  // Sem ouvinte, um erro de spawn derrubaria o processo principal; o onExit já trata o fim do auxiliar
  child.on('error', () => undefined);
  child.stdin.on('error', () => undefined);
  return {
    write: (data) => void child.stdin.write(data),
    onData: (cb) => void child.stdout.on('data', cb),
    onExit: (cb) => void child.on('close', cb),
    kill: () => void child.kill()
  };
}

/** Sessões RDP embutidas em abas (janela do Windows sobre a área da aba). Canais: rdp:session-* */
export function registerRdpSessionHandlers(ctx: IpcContext): void {
  const configDir = path.dirname(ctx.configService.getConfigFilePath());
  const service = new RdpSessionService(ctx.configService, {
    platform: process.platform,
    ensureBinary: () =>
      ensureRdpHostBinary({
        // Instalado: em resources/ (extraResources); em desenvolvimento: na pasta do projeto
        sourceCandidates: [
          path.join(process.resourcesPath ?? '', 'rdp-host', 'RdpHost.cs'),
          path.join(app.getAppPath(), 'native', 'rdp-host', 'RdpHost.cs'),
          path.join(process.cwd(), 'native', 'rdp-host', 'RdpHost.cs')
        ],
        cacheDir: path.join(configDir, 'rdp-host')
      }),
    spawnHost: toHostProcess,
    getParentHandle: () => windowHandle(ctx),
    emit: (session) => {
      if (!ctx.mainWindow.isDestroyed()) ctx.mainWindow.webContents.send('rdp:session-event', session);
    }
  });
  app.on('before-quit', () => service.closeAll());

  const bounds = (value: unknown): RdpBounds | null => {
    const b = value as Partial<RdpBounds> | null | undefined;
    return b && [b.x, b.y, b.width, b.height].every((n) => typeof n === 'number' && Number.isFinite(n)) ? (b as RdpBounds) : null;
  };

  ipcMain.handle('rdp:session-supported', async () => service.isSupported());
  ipcMain.handle('rdp:session-list', async () => service.list());
  ipcMain.handle('rdp:session-open', async (_, serverId: string, area: RdpBounds | null) => service.open(String(serverId ?? ''), bounds(area)));
  ipcMain.handle('rdp:session-open-quick', async (_, input: RdpQuickConnectInput, area: RdpBounds | null) => service.openQuick(input ?? { host: '' }, bounds(area)));
  // Salva na lista a conexão rápida aberta (com a senha digitada, que só o processo principal guarda)
  ipcMain.handle('rdp:session-save-quick', async (_, id: string) => {
    const server = service.quickServer(String(id ?? ''));
    if (!server) return { success: false, error: 'Conexão rápida não encontrada.' };
    const saved = new TerminalServerService(ctx.configService).saveServer({ ...server, id: undefined });
    if (saved.success) service.markQuickSaved(server.id);
    return saved;
  });
  ipcMain.handle('rdp:session-layout', async (_, activeId: string | null, area: RdpBounds | null) => {
    service.layout(activeId ? String(activeId) : null, bounds(area));
  });
  ipcMain.handle('rdp:session-reconnect', async (_, id: string) => service.reconnect(String(id ?? '')));
  ipcMain.handle('rdp:session-disconnect', async (_, id: string) => service.disconnect(String(id ?? '')));
  ipcMain.handle('rdp:session-close', async (_, id: string) => service.close(String(id ?? '')));
  ipcMain.handle('rdp:session-focus', async (_, id: string) => service.focus(String(id ?? '')));
  // Tela cheia = a janela do Hub inteira; a área da aba cresce e a sessão acompanha
  ipcMain.handle('rdp:session-fullscreen', async (_, on: boolean) => {
    if (!ctx.mainWindow.isDestroyed()) ctx.mainWindow.setFullScreen(Boolean(on));
  });
  registerRecordingHandlers(ctx);
}
