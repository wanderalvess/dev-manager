import type { ElectronAPI } from '../../../../preload/index';
import type { RecordingSaveResult } from '../../../../shared/recordingTypes';

/** Gravação de tela depende da captura e do disco do app desktop. */
export function createRecordingApi() {
  return {
    recordingHubMonitor: async (): Promise<string | null> => null,
    recordingSave: (): Promise<RecordingSaveResult> => Promise.reject(new Error('A gravação de tela só existe no app desktop.')),
    recordingOpenFolder: async (): Promise<boolean> => false
  } satisfies Partial<ElectronAPI>;
}
