import { ipcRenderer } from 'electron';
import type { TdnDocResult } from '../shared/tdnDoc';

export const tdnDocApi = {
  /** Rascunho da documentação do TDN de uma issue; não publica nada. */
  tdnDocDraft: (issueKey: string): Promise<TdnDocResult> => ipcRenderer.invoke('tdn-doc:draft', issueKey)
};
