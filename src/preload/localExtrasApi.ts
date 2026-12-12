import { ipcRenderer } from 'electron';
import type { LocalExtraId, LocalExtraInstallResult, LocalExtraProgress, LocalExtrasStatusResult } from '../shared/localExtras';

/** Canais local-extras:* do preload: complementos do ambiente local para a integração do PDV. */
export const localExtrasApi = {
  getLocalExtrasStatus: (): Promise<LocalExtrasStatusResult> => ipcRenderer.invoke('local-extras:status'),
  installLocalExtra: (id: LocalExtraId, file: string): Promise<LocalExtraInstallResult> => ipcRenderer.invoke('local-extras:install', id, file),
  onLocalExtraProgress: (callback: (progress: LocalExtraProgress) => void) => {
    const subscription = (_: unknown, progress: LocalExtraProgress) => callback(progress);
    ipcRenderer.on('local-extras:progress', subscription);
    return () => {
      ipcRenderer.removeListener('local-extras:progress', subscription);
    };
  }
};
