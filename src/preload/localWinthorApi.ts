import { ipcRenderer } from 'electron';
import type { LocalWinthorStatusResponse } from '../shared/localWinthorEnv';

/** Canal winthor:local-status do preload (ambiente WinThor instalado no Windows, só leitura). */
export const localWinthorApi = {
  getLocalWinthorStatus: (): Promise<LocalWinthorStatusResponse> => ipcRenderer.invoke('winthor:local-status')
};
