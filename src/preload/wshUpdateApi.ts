import { ipcRenderer } from 'electron';
import type {
  WshClearCacheResult,
  WshInstallerListResult,
  WshUpdateApplyResult,
  WshUpdateInspectResult,
  WshUpdatePrepareResult,
  WshUpdateProbeResult,
  WshUpdateProgress,
  WshUpdateRequest
} from '../shared/wshUpdate';
import type { LocalWshApplyResult, LocalWshInspectResult, LocalWshInstallerResult, LocalWshPrepareRequest, LocalWshPrepareResult } from '../shared/localWshUpdate';
import type { LocalWshAnswers, LocalWshAutoInstallResult, LocalWshInstallCheck } from '../shared/localWshInstall';

/** Canais wsh-update:* do preload: atualizar o jar do WSH de um container. */
export const wshUpdateApi = {
  inspectWshUpdate: (req: WshUpdateRequest): Promise<WshUpdateInspectResult> => ipcRenderer.invoke('wsh-update:inspect', req),
  probeWshInstaller: (version: string): Promise<WshUpdateProbeResult> => ipcRenderer.invoke('wsh-update:probe', version),
  listWshInstallers: (): Promise<WshInstallerListResult> => ipcRenderer.invoke('wsh-update:list-installers'),
  clearWshUpdateCache: (): Promise<WshClearCacheResult> => ipcRenderer.invoke('wsh-update:clear-cache'),
  prepareWshUpdate: (req: WshUpdateRequest): Promise<WshUpdatePrepareResult> => ipcRenderer.invoke('wsh-update:prepare', req),
  applyWshUpdate: (req: WshUpdateRequest): Promise<WshUpdateApplyResult> => ipcRenderer.invoke('wsh-update:apply', req),
  rollbackWshUpdate: (req: WshUpdateRequest & { backup?: string }): Promise<WshUpdateApplyResult> => ipcRenderer.invoke('wsh-update:rollback', req),
  // WSH instalado no Windows (ambiente local); o progresso chega pelo mesmo onWshUpdateProgress
  inspectLocalWsh: (): Promise<LocalWshInspectResult> => ipcRenderer.invoke('wsh-local:inspect'),
  prepareLocalWsh: (req: LocalWshPrepareRequest): Promise<LocalWshPrepareResult> => ipcRenderer.invoke('wsh-local:prepare', req),
  applyLocalWsh: (version: string): Promise<LocalWshApplyResult> => ipcRenderer.invoke('wsh-local:apply', version),
  rollbackLocalWsh: (backup?: string): Promise<LocalWshApplyResult> => ipcRenderer.invoke('wsh-local:rollback', backup),
  openLocalWshInstaller: (version: string): Promise<LocalWshInstallerResult> => ipcRenderer.invoke('wsh-local:open-installer', version),
  checkLocalWshInstall: (): Promise<LocalWshInstallCheck> => ipcRenderer.invoke('wsh-local:install-check'),
  installLocalWsh: (answers: LocalWshAnswers): Promise<LocalWshAutoInstallResult> => ipcRenderer.invoke('wsh-local:install', answers),
  onWshUpdateProgress: (callback: (progress: WshUpdateProgress) => void) => {
    const subscription = (_: unknown, progress: WshUpdateProgress) => callback(progress);
    ipcRenderer.on('wsh-update:progress', subscription);
    return () => {
      ipcRenderer.removeListener('wsh-update:progress', subscription);
    };
  }
};
