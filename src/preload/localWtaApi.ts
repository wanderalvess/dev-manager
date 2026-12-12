import { ipcRenderer } from 'electron';
import type { LocalWtaAnswers, LocalWtaInspectResult, LocalWtaInstallResult, LocalWtaPortsResult, LocalWtaProgress } from '../shared/localWtaInstall';

/** Canais wta-local:* do preload: instalar o WTA no Windows pelo instalador oficial. */
export const localWtaApi = {
  inspectLocalWta: (): Promise<LocalWtaInspectResult> => ipcRenderer.invoke('wta-local:inspect'),
  checkLocalWtaPorts: (answers: LocalWtaAnswers): Promise<LocalWtaPortsResult> => ipcRenderer.invoke('wta-local:check-ports', answers),
  openLocalWtaInstaller: (): Promise<LocalWtaInstallResult> => ipcRenderer.invoke('wta-local:open-installer'),
  installLocalWta: (answers: LocalWtaAnswers): Promise<LocalWtaInstallResult> => ipcRenderer.invoke('wta-local:install', answers),
  onLocalWtaProgress: (callback: (progress: LocalWtaProgress) => void) => {
    const subscription = (_: unknown, progress: LocalWtaProgress) => callback(progress);
    ipcRenderer.on('wta-local:progress', subscription);
    return () => {
      ipcRenderer.removeListener('wta-local:progress', subscription);
    };
  }
};
