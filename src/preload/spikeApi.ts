import { ipcRenderer } from 'electron';
import type { EvidenceReportFiles } from '../shared/evidenceTypes';
import type { SpikeDocumentInput } from '../shared/spikeDocument';
import type { SpikeCommentMode, SpikeJiraPreview, SpikeJiraResult } from '../shared/spikeJira';
import type { SpikeCreateInput, SpikeView } from '../shared/spikeView';

export interface SpikeListEntry {
  sessionId: string;
  issueKey?: string;
  title: string;
  verdict?: SpikeView['doc']['verdict'];
  updatedAt: string;
}

/** Documento de Spike (módulo Evidências). */
export const spikeApi = {
  spikeList: (): Promise<SpikeListEntry[]> => ipcRenderer.invoke('spike:list'),
  spikeGet: (sessionId: string): Promise<SpikeView> => ipcRenderer.invoke('spike:get', sessionId),
  spikeCreate: (input: SpikeCreateInput): Promise<SpikeView & { warning?: string }> => ipcRenderer.invoke('spike:create', input),
  spikeUpdate: (sessionId: string, patch: SpikeDocumentInput): Promise<SpikeView> => ipcRenderer.invoke('spike:update', sessionId, patch),
  spikeDelete: (sessionId: string): Promise<void> => ipcRenderer.invoke('spike:delete', sessionId),
  spikeReport: (sessionId: string, withPdf: boolean): Promise<EvidenceReportFiles> => ipcRenderer.invoke('spike:report', sessionId, withPdf),
  spikePreviewJira: (sessionId: string, mode: SpikeCommentMode): Promise<SpikeJiraPreview> => ipcRenderer.invoke('spike:preview-jira', sessionId, mode),
  spikePublishJira: (sessionId: string, input: { mode: SpikeCommentMode; comment?: string }): Promise<SpikeJiraResult> => ipcRenderer.invoke('spike:publish-jira', sessionId, input),
  spikeOpenFile: (sessionId: string, ext: 'html' | 'pdf'): Promise<boolean> => ipcRenderer.invoke('spike:open-file', sessionId, ext)
};
