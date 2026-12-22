import { ipcRenderer } from 'electron';
import type { RecordingSaveResult } from '../shared/recordingTypes';

/** Gravações de tela salvas em pasta. Pasta vazia = a pasta de gravações do Hub. */
export const recordingApi = {
  recordingHubMonitor: (): Promise<string | null> => ipcRenderer.invoke('recording:hub-monitor'),
  recordingSave: (data: ArrayBuffer, name: string, folder?: string): Promise<RecordingSaveResult> => ipcRenderer.invoke('recording:save', data, name, folder),
  recordingOpenFolder: (folder?: string): Promise<boolean> => ipcRenderer.invoke('recording:open-folder', folder)
};
