import type { ElectronAPI } from '../../../../preload/index';
import type { TdnDocResult } from '../../../../shared/tdnDoc';
import type { BridgeDeps } from './core';

/** Adaptador web (REST) do canal tdn-doc:draft. */
export function createTdnDocApi({ apiFetch }: BridgeDeps) {
  return {
    tdnDocDraft: (issueKey: string) => apiFetch<TdnDocResult>('/api/tdn-doc/draft', { method: 'POST', body: JSON.stringify({ issueKey }) })
  } satisfies Partial<ElectronAPI>;
}
