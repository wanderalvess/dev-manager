import type { LocalWinthorStatusResponse } from '../../../../shared/localWinthorEnv';
import type { ElectronAPI } from '../../../../preload/index';
import type { BridgeDeps } from './core';

/** Adaptador web (REST) do canal winthor:local-status. */
export function createLocalWinthorApi({ apiFetch }: BridgeDeps) {
  return {
    getLocalWinthorStatus: (): Promise<LocalWinthorStatusResponse> => apiFetch('/api/winthor/local-status')
  } satisfies Partial<ElectronAPI>;
}
