import { execFile } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { ipcMain, shell } from 'electron';
import { wslService } from '../../services/WslService';
import { WshUpdateService } from '../../services/wsh/WshUpdateService';
import { defaultLocalWshIo, LocalWshUpdateService } from '../../services/wsh/LocalWshUpdateService';
import { LocalWshInstallService } from '../../services/wsh/LocalWshInstallService';
import { downloadInstaller } from '../../services/wsh/wshInstallerDownload';
import { extractArchiveTree, extractFromArchive } from '../../services/wsh/sevenZipExtract';
import { findLocalWshRoot, portOpen, readWtaDbSuggestion, tcpOpen } from '../../services/winthor/localWinthorStatus';
import type { LocalWshAnswers } from '../../../shared/localWshInstall';
import { LOCAL_WSH_SERVICE } from '../../../shared/localWinthorEnv';
import type { LocalWshPrepareRequest } from '../../../shared/localWshUpdate';
import { safeSend } from '../../utils/ipcSend';
import type { WshUpdateRequest } from '../../../shared/wshUpdate';
import type { IpcContext } from '../ipcContext';

/** Atualização do jar do WSH de um container (wsh-update:*) e do WSH instalado no Windows (wsh-local:*). */
export function registerWshUpdateHandlers(ctx: IpcContext): void {
  const service = new WshUpdateService(async () => (await wslService.findDockerWslDistro()) || undefined);
  const { mainWindow } = ctx;
  const progress = (p: unknown) => safeSend(mainWindow, 'wsh-update:progress', p);

  ipcMain.handle('wsh-update:inspect', async (_, req: WshUpdateRequest) => service.inspect(req));
  ipcMain.handle('wsh-update:probe', async (_, version: string) => service.probe(version));
  ipcMain.handle('wsh-update:list-installers', async () => service.listInstallers());
  ipcMain.handle('wsh-update:clear-cache', async () => service.clearCache());
  ipcMain.handle('wsh-update:prepare', async (_, req: WshUpdateRequest) => service.prepare(req, progress));
  ipcMain.handle('wsh-update:apply', async (_, req: WshUpdateRequest) => service.apply(req, progress));
  ipcMain.handle('wsh-update:rollback', async (_, req: WshUpdateRequest & { backup?: string }) => service.rollback(req, progress));

  // WSH instalado no Windows: mesma faixa de progresso (wsh-update:progress)
  const local = new LocalWshUpdateService({
    ...defaultLocalWshIo,
    findRoot: () => findLocalWshRoot(ctx.configService.getSettings()),
    serviceState: () => ctx.windowsService.getServiceStatus(LOCAL_WSH_SERVICE),
    startService: () => ctx.windowsService.startService(LOCAL_WSH_SERVICE),
    stopService: () => ctx.windowsService.stopService(LOCAL_WSH_SERVICE),
    // shell.openPath devolve '' quando abriu; o Windows mostra o aviso de administrador do próprio instalador
    openFile: async (file) => (await shell.openPath(file)) === ''
  });
  ipcMain.handle('wsh-local:inspect', async () => local.inspect());
  ipcMain.handle('wsh-local:prepare', async (_, req: LocalWshPrepareRequest) => local.prepare(req ?? {}, progress));
  ipcMain.handle('wsh-local:apply', async (_, version: string) => local.apply(version, progress));
  ipcMain.handle('wsh-local:rollback', async (_, backup?: string) => local.rollback(backup, progress));
  ipcMain.handle('wsh-local:open-installer', async (_, version: string) => local.downloadAndOpenInstaller(version, progress));

  // Primeira instalação do WSH sem telas (roda o instalador oficial com arquivo de respostas)
  const installer = new LocalWshInstallService({
    current: async () => ({ serviceExists: !['UNKNOWN', 'NOT_INSTALLED'].includes(await ctx.windowsService.getServiceStatus(LOCAL_WSH_SERVICE)), root: findLocalWshRoot(ctx.configService.getSettings()) }),
    isAdmin: () => ctx.windowsService.checkAdminPrivileges(),
    savedPassword: (id) => ctx.configService.getSettings().databaseConnections?.find((c) => c.id === id && c.type === 'oracle')?.password || undefined,
    portBusy: portOpen,
    dbReachable: (host, port) => tcpOpen(host, port, 3000),
    wtaDb: () => readWtaDbSuggestion(ctx.configService.getSettings()),
    download: downloadInstaller,
    extractTree: (archive, outDir) => extractArchiveTree(archive, outDir),
    readSpec: async (jar) => {
      const out = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-wsh-spec-'));
      try {
        await extractFromArchive(jar, out, ['resources/userInputSpec.xml'], 120000);
        return fs.readFileSync(path.join(out, 'userInputSpec.xml'), 'utf8');
      } finally {
        fs.rmSync(out, { recursive: true, force: true });
      }
    },
    run: (file, args, cwd) =>
      new Promise((resolve) => {
        execFile(file, args, { cwd, timeout: 30 * 60 * 1000, windowsHide: true, maxBuffer: 16 * 1024 * 1024 }, (err, stdout, stderr) => {
          const code = (err as { code?: unknown } | null)?.code;
          resolve({ code: err ? (typeof code === 'number' ? code : 1) : 0, output: `${stdout}\n${stderr}` });
        });
      })
  });
  ipcMain.handle('wsh-local:install-check', async () => installer.check());
  ipcMain.handle('wsh-local:install', async (_, answers: LocalWshAnswers) => installer.install(answers, progress));
}
