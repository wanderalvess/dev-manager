import { execFile } from 'child_process';
import fs from 'fs';
import { ipcMain, shell } from 'electron';
import { LocalWtaInstallService } from '../../services/winthor/LocalWtaInstallService';
import { getLocalWinthorStatus, portOpen, tcpOpen } from '../../services/winthor/localWinthorStatus';
import { wtaLoginAnswers } from '../../services/winthor/wtaLoginProbe';
import { downloadUrl } from '../../services/wsh/wshInstallerDownload';
import { extractArchiveTree, extractFromArchive } from '../../services/wsh/sevenZipExtract';
import type { LocalWtaAnswers } from '../../../shared/localWtaInstall';
import { safeSend } from '../../utils/ipcSend';
import type { IpcContext } from '../ipcContext';

const INSTALL_TIMEOUT_MS = 40 * 60 * 1000;

/** Instalação do WTA no Windows pelo instalador oficial (wta-local:*). */
export function registerLocalWtaHandlers(ctx: IpcContext): void {
  const { mainWindow } = ctx;
  const progress = (p: unknown) => safeSend(mainWindow, 'wta-local:progress', p);
  const service = new LocalWtaInstallService({
    current: async () => {
      const settings = ctx.configService.getSettings();
      const res = await getLocalWinthorStatus(settings);
      if (!res.success) throw new Error(res.error);
      const { status } = res;
      const tns = settings.oracleTnsnamesPath;
      return { serviceExists: Boolean(status.wta?.service), root: status.wta?.root, tnsnamesPath: tns && fs.existsSync(tns) ? tns : undefined };
    },
    isAdmin: () => ctx.windowsService.checkAdminPrivileges(),
    savedPassword: (id) => ctx.configService.getSettings().databaseConnections?.find((c) => c.id === id && c.type === 'oracle')?.password || undefined,
    portBusy: portOpen,
    download: (url, dest, onProgress) => downloadUrl(url, dest, onProgress, fetch, 60 * 60 * 1000),
    extractFiles: (archive, outDir, patterns) => extractFromArchive(archive, outDir, patterns, 600000),
    extractTree: (archive, outDir) => extractArchiveTree(archive, outDir),
    run: (file, args, cwd) =>
      new Promise((resolve) => {
        execFile(file, args, { cwd, timeout: INSTALL_TIMEOUT_MS, windowsHide: true, maxBuffer: 16 * 1024 * 1024 }, (err, stdout, stderr) => {
          const code = err ? (typeof (err as { code?: unknown }).code === 'number' ? ((err as { code: number }).code) : 1) : 0;
          resolve({ code, output: `${stdout}\n${stderr}` });
        });
      }),
    openFile: async (file) => (await shell.openPath(file)) === '',
    dbReachable: (host, port) => tcpOpen(host, port, 3000),
    runDbUpdate: async (db, sql, binds) => {
      const res = await ctx.databaseService.executeQuery(
        { id: 'wta-local-install', name: 'WTA local', type: 'oracle', host: db.host, port: db.port, database: db.service, user: db.user, password: db.password, oracleMode: db.mode },
        sql,
        1,
        binds
      );
      if (!res.success) throw new Error(res.error ?? 'o banco recusou o comando');
      return res.affectedRows ?? 0;
    },
    apiAnswers: wtaLoginAnswers,
    restartService: async () => {
      await ctx.windowsService.stopService('WinThor');
      return ctx.windowsService.startService('WinThor');
    }
  });

  ipcMain.handle('wta-local:inspect', async () => service.inspect());
  ipcMain.handle('wta-local:check-ports', async (_, answers: LocalWtaAnswers) => service.checkPorts(answers));
  ipcMain.handle('wta-local:open-installer', async () => service.downloadAndOpen(progress));
  ipcMain.handle('wta-local:install', async (_, answers: LocalWtaAnswers) => service.install(answers, progress));
}
