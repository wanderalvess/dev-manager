import { ipcRenderer } from 'electron';
import type { LocalDesktopInspect, LocalDesktopInstallResult, LocalDesktopPlan, LocalDesktopProgress } from '../shared/localWinthorDesktop';

/** Canais winthor-desktop:* do preload: copiar o WinThor desktop para C:\Winthor. */
export const localDesktopApi = {
  inspectLocalDesktop: (): Promise<LocalDesktopInspect> => ipcRenderer.invoke('winthor-desktop:inspect'),
  pickLocalDesktopSource: (kind: 'zip' | 'folder'): Promise<LocalDesktopInspect> => ipcRenderer.invoke('winthor-desktop:pick-source', kind),
  pickLocalDesktopIni: (): Promise<LocalDesktopInspect> => ipcRenderer.invoke('winthor-desktop:pick-ini'),
  planLocalDesktop: (includeRoutines: boolean): Promise<LocalDesktopPlan> => ipcRenderer.invoke('winthor-desktop:plan', includeRoutines),
  installLocalDesktop: (includeRoutines: boolean): Promise<LocalDesktopInstallResult> => ipcRenderer.invoke('winthor-desktop:install', includeRoutines),
  cancelLocalDesktop: (): Promise<void> => ipcRenderer.invoke('winthor-desktop:cancel'),
  openLocalDesktopMenu: (): Promise<{ success: boolean; error?: string }> => ipcRenderer.invoke('winthor-desktop:open-menu'),
  onLocalDesktopProgress: (callback: (progress: LocalDesktopProgress) => void) => {
    const subscription = (_: unknown, progress: LocalDesktopProgress) => callback(progress);
    ipcRenderer.on('winthor-desktop:progress', subscription);
    return () => {
      ipcRenderer.removeListener('winthor-desktop:progress', subscription);
    };
  }
};
