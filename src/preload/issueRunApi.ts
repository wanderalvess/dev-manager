import { ipcRenderer } from 'electron';
import type { IssueRunAccessCheck } from '../shared/issueRunAccess';
import type { IssueRun, IssueRunCreateInput, IssueRunListItem, IssueRunPatch, IssueRunSendInput, IssueRunSendPreview } from '../shared/issueRun';

/** Canais issue-run:* do preload (fluxo "Testar pela issue"), isolados para não crescer o index.ts. */
export const issueRunApi = {
  issueRunList: (): Promise<IssueRunListItem[]> => ipcRenderer.invoke('issue-run:list'),
  issueRunCreate: (input: IssueRunCreateInput): Promise<IssueRun> => ipcRenderer.invoke('issue-run:create', input),
  issueRunGet: (id: string): Promise<IssueRun> => ipcRenderer.invoke('issue-run:get', id),
  issueRunDelete: (id: string): Promise<boolean> => ipcRenderer.invoke('issue-run:delete', id),
  issueRunUpdate: (id: string, patch: IssueRunPatch): Promise<IssueRun> => ipcRenderer.invoke('issue-run:update', id, patch),
  issueRunCheckAccess: (id: string): Promise<IssueRunAccessCheck[]> => ipcRenderer.invoke('issue-run:check-access', id),
  issueRunLoadCases: (id: string): Promise<IssueRun> => ipcRenderer.invoke('issue-run:load-cases', id),
  issueRunAddCases: (id: string, caseKeys: string[]): Promise<IssueRun> => ipcRenderer.invoke('issue-run:add-cases', id, caseKeys),
  issueRunSelectCases: (id: string, caseKeys: string[]): Promise<IssueRun> => ipcRenderer.invoke('issue-run:select-cases', id, caseKeys),
  issueRunStart: (id: string): Promise<IssueRun> => ipcRenderer.invoke('issue-run:start', id),
  issueRunRefresh: (id: string): Promise<IssueRun> => ipcRenderer.invoke('issue-run:refresh', id),
  issueRunSendPreview: (id: string): Promise<IssueRunSendPreview> => ipcRenderer.invoke('issue-run:send-preview', id),
  issueRunSend: (id: string, input: IssueRunSendInput): Promise<IssueRun> => ipcRenderer.invoke('issue-run:send', id, input)
};
