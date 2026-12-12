import { app, ipcMain } from 'electron';
import { wslService } from '../../services/WslService';
import { getAppDataDir } from '../../services/ConfigService';
import { InfrDiagnosticService } from '../../services/infr/InfrDiagnosticService';
import type { InfrDiagnosticRequest } from '../../../shared/infrDiagnosticTypes';
import { InfrVersionService } from '../../services/infr/InfrVersionService';
import type { InfrEnvSaveRequest, InfrManifestSaveRequest, InfrVersionPreviewRequest } from '../../../shared/infrVersionManifest';
import { InfrEnvCheckService } from '../../services/infr/InfrEnvCheckService';
import { InfrOriginCheckService } from '../../services/infr/InfrOriginCheckService';
import { InfrFirstStepsService } from '../../services/infr/InfrFirstStepsService';
import { InfrFirstStepsActions } from '../../services/infr/InfrFirstStepsActions';
import { InfrActiveEnvService } from '../../services/infr/InfrActiveEnvService';
import { InfrStartCapture } from '../../services/infr/InfrStartCapture';
import { InfrStartEnvService } from '../../services/infr/InfrStartEnvService';
import { safeSend } from '../../utils/ipcSend';
import type { InfrFirstStepsActionRequest } from '../../../shared/infrFirstSteps';
import type { InfrCheckCommandId, InfrRole } from '../../../shared/infrEnvCheck';
import type { IpcContext } from '../ipcContext';

/** WSL, snapshots e INFR-Docker. Canais: infr:*, wsl:* */
export function registerWslHandlers(ctx: IpcContext): void {
  const { dockerService } = ctx;
  // O INFR-Docker é procurado primeiro no Diretório de Repositórios Git das Configurações
  wslService.setProjectsRootProvider(() => ctx.configService.getSettings().projectsPath);
  const infrVersionService = new InfrVersionService(wslService, ctx.routine801Service);
  const infrEnvCheckService = new InfrEnvCheckService(wslService);
  const infrDiagnosticService = new InfrDiagnosticService(wslService, infrEnvCheckService, { hubVersion: () => app.getVersion(), dataDir: getAppDataDir });
  const infrOriginCheckService = new InfrOriginCheckService(wslService, ctx.routine801Service);
  const infrFirstStepsService = new InfrFirstStepsService(wslService, ctx.routine801Service);
  const infrFirstStepsActions = new InfrFirstStepsActions(wslService);
  const infrActiveEnvService = new InfrActiveEnvService(infrVersionService, ctx.configService);
  const startCapture = InfrStartCapture.withDefaults(getAppDataDir);
  const infrStartEnvService = InfrStartEnvService.withDefaults(
    (distro) => infrVersionService.listEnvironments(distro),
    async (url) => {
      const r = await ctx.routine801Service.testWtaLogin(url);
      return { ok: r.ok, needsCredentials: r.needsCredentials, error: r.error };
    },
    (distro, env) => startCapture.begin(distro, env)
  );

  // Sobe o ambiente esperando cada parte ficar pronta; o progresso vai pelo mesmo canal da sequência de containers
  ipcMain.handle('infr:start-environment', async (_, req: { distro?: string; name: string }) => {
    return await infrStartEnvService.start(req, (step) => safeSend(ctx.mainWindow, 'docker:sequence-progress', step));
  });

  ipcMain.handle('infr:active-env-list', async (_, distro?: string) => {
    return await infrActiveEnvService.list(distro);
  });

  ipcMain.handle('infr:active-env-apply', async (_, req: { distro?: string; name: string }) => {
    return await infrActiveEnvService.apply(req);
  });

  ipcMain.handle('infr:active-env-clear', () => {
    return infrActiveEnvService.clear();
  });

  ipcMain.handle('infr:first-steps', async (_, req: { distro?: string; infrPath?: string; version?: string }) => {
    return await infrFirstStepsService.check(req);
  });

  ipcMain.handle('infr:first-steps-action', async (_, req: InfrFirstStepsActionRequest) => {
    return await infrFirstStepsActions.run(req);
  });

  ipcMain.handle('infr:origin-check', async (_, req: { distro?: string; infrPath?: string; fromEnv: string }) => {
    return await infrOriginCheckService.check(req);
  });

  ipcMain.handle('infr:version-environments', async (_, distro?: string) => {
    return await infrVersionService.listEnvironments(distro);
  });

  ipcMain.handle('infr:version-env-template', async (_, { distro, from }: { distro?: string; from: string }) => {
    return await infrVersionService.envTemplate(distro, from);
  });

  ipcMain.handle('infr:version-env-save', async (_, req: InfrEnvSaveRequest) => {
    return await infrVersionService.saveEnvFiles(req);
  });

  ipcMain.handle('infr:version-preview', async (_, req: InfrVersionPreviewRequest) => {
    return await infrVersionService.preview(req);
  });

  ipcMain.handle('infr:version-save', async (_, req: InfrManifestSaveRequest) => {
    return infrVersionService.saveManifest(req);
  });

  ipcMain.handle('infr:env-check', async (_, { distro, name }: { distro?: string; name: string }) => {
    return await infrEnvCheckService.check(distro, name);
  });

  ipcMain.handle('infr:env-fix', async (_, req: { distro?: string; name: string; role: InfrRole; action: 'start' | 'restart' }) => {
    return await infrEnvCheckService.fixContainer(req.distro, req.name, req.role, req.action);
  });

  ipcMain.handle('infr:diagnostic', async (_, req: InfrDiagnosticRequest) => {
    return await infrDiagnosticService.build(req);
  });

  ipcMain.handle('infr:env-check-terminal', async (_, req: { distro?: string; name: string; id: InfrCheckCommandId; wtaPort?: number }) => {
    return await infrEnvCheckService.openCheckTerminal(req.distro, req.name, req.id, req.wtaPort);
  });

  ipcMain.handle('wsl:list-distros', async () => {
    return await dockerService.checkDockerStatus().then((s) => s.availableDistros || []);
  });

  ipcMain.handle('wsl:start-docker-daemon', async (_, distro: string) => {
    return await wslService.startDockerDaemon(distro);
  });

  ipcMain.handle('wsl:terminate-distro', async (_, distro: string) => {
    return await wslService.terminateDistro(distro);
  });

  ipcMain.handle('wsl:open-terminal', async (_, distro: string) => {
    return await wslService.openWslTerminal(distro);
  });

  ipcMain.handle('wsl:get-distro-ip', async (_, distro?: string) => {
    return await wslService.getDistroIp(distro);
  });

  ipcMain.handle('wsl:open-dumps-folder', async (_, distro?: string) => {
    return await wslService.openDumpsFolder(distro);
  });

  ipcMain.handle('wsl:list-dmp-files', async (_, distro?: string) => {
    return await wslService.listDmpFiles(distro);
  });

  ipcMain.handle('wsl:generate-md5', (_, text: string) => {
    return wslService.generateMd5(text);
  });

  ipcMain.handle('wsl:check-wsh-prerequisites', async (_, distro?: string) => {
    return await wslService.checkWshPrerequisites(distro);
  });

  ipcMain.handle('wsl:open-opt-folder', async (_, distro?: string) => {
    return await wslService.openWslOptFolder(distro);
  });

  ipcMain.handle('wsl:get-environments', async () => {
    return wslService.loadContainerManagerConfig();
  });

  ipcMain.handle('wsl:save-environment', async (_, env: any) => {
    if (!env || !env.name) {
      throw new Error('Dados de ambiente inválidos.');
    }
    return wslService.saveContainerManagerEnvironment(env);
  });

  ipcMain.handle('wsl:delete-environment', async (_, id: string) => {
    return wslService.deleteContainerManagerEnvironment(id);
  });

  ipcMain.handle('wsl:get-snapshots-dir', () => {
    return wslService.getSnapshotsDir();
  });

  ipcMain.handle('wsl:set-snapshots-dir', (_, dir: string) => {
    return wslService.setSnapshotsDir(dir);
  });

  ipcMain.handle('wsl:list-snapshots', async (_, dir?: string) => {
    return await wslService.listSnapshots(dir);
  });

  ipcMain.handle('wsl:import-snapshot', async (_, params: { distroName: string; installDir: string; tarPath: string }) => {
    return await wslService.importSnapshot(params.distroName, params.installDir, params.tarPath);
  });

  ipcMain.handle('wsl:export-snapshot', async (_, params: { distroName: string; outputPath: string }) => {
    return await wslService.exportSnapshot(params.distroName, params.outputPath);
  });

  ipcMain.handle('wsl:unregister-distro', async (_, distroName: string) => {
    return await wslService.unregisterDistro(distroName);
  });

  ipcMain.handle('infr:check-scripts', async (_, customPath?: string) => {
    return await wslService.checkInfrDockerScripts(customPath);
  });

  ipcMain.handle('infr:run-setup-script', async (_, { scriptType, options }: { scriptType: 'oracle' | 'wta' | 'wsh'; options: any }) => {
    return await wslService.runInfrSetupScript(scriptType, options);
  });
}
