import { ipcRenderer } from 'electron';
import type {
  KbAskResponse,
  KbChatRequest,
  KbChatResponse,
  KbCodeScan,
  KbDivergenceReport,
  KbOpenWikiInfo,
  KbPublishCodeResult,
  KbRelatedLinks,
  KbSearchRequest,
  KbSearchResponse
} from '../shared/knowledgeBaseTypes';
import type { KbAskParams } from '../main/services/kb/KnowledgeBaseClient';
import type { KbImportProgress, KbImportSummary } from '../main/services/kb/KnowledgeBaseImportService';
import type { KbEmbeddingsProgress, KbStatus } from '../main/services/kb/KnowledgeBaseService';
import type { EmbeddingSyncResult } from '../main/services/kb/KnowledgeBaseEmbeddingSync';

/** Canais kb:* do preload (Base de Conhecimento compartilhada), isolados para não crescer o index.ts. */
export const knowledgeBaseApi = {
  kbStatus: (): Promise<KbStatus> => ipcRenderer.invoke('kb:status'),
  kbSearch: (request: KbSearchRequest): Promise<KbSearchResponse> => ipcRenderer.invoke('kb:search', request),
  kbAsk: (params: KbAskParams): Promise<KbAskResponse> => ipcRenderer.invoke('kb:ask', params),
  kbChat: (request: KbChatRequest): Promise<KbChatResponse> => ipcRenderer.invoke('kb:chat', request),
  kbTestCopilot: (): Promise<{ ok: true; reply: string }> => ipcRenderer.invoke('kb:test-copilot'),
  kbDivergences: (module?: string, limit?: number): Promise<KbDivergenceReport> =>
    ipcRenderer.invoke('kb:divergences', module, limit),
  kbRelatedLinks: (): Promise<KbRelatedLinks> => ipcRenderer.invoke('kb:related-links'),
  kbSetRelatedLinks: (code: string, tdnIds: string[]): Promise<KbRelatedLinks> =>
    ipcRenderer.invoke('kb:set-related-links', code, tdnIds),
  kbScanCode: (projectPath: string, module?: string): Promise<KbCodeScan> => ipcRenderer.invoke('kb:scan-code', projectPath, module),
  kbScanCodeFolder: (folderPath: string, module?: string): Promise<KbCodeScan> => ipcRenderer.invoke('kb:scan-code-folder', folderPath, module),
  kbDetectOpenWiki: (projectPath: string): Promise<KbOpenWikiInfo | null> => ipcRenderer.invoke('kb:detect-openwiki', projectPath),
  kbPublishCode: (scanId: string, ids: string[], overrides?: Record<string, string>): Promise<KbPublishCodeResult> =>
    ipcRenderer.invoke('kb:publish-code', scanId, ids, overrides),
  kbImport: (version?: string): Promise<KbImportSummary> => ipcRenderer.invoke('kb:import', version),
  kbSyncEmbeddings: (): Promise<EmbeddingSyncResult> => ipcRenderer.invoke('kb:sync-embeddings'),
  onKbEmbeddingsProgress: (callback: (progress: KbEmbeddingsProgress) => void) => {
    const subscription = (_: unknown, progress: KbEmbeddingsProgress) => callback(progress);
    ipcRenderer.on('kb:embeddings-progress', subscription);
    return () => {
      ipcRenderer.removeListener('kb:embeddings-progress', subscription);
    };
  },
  onKbImportProgress: (callback: (progress: KbImportProgress) => void) => {
    const subscription = (_: unknown, progress: KbImportProgress) => callback(progress);
    ipcRenderer.on('kb:import-progress', subscription);
    return () => {
      ipcRenderer.removeListener('kb:import-progress', subscription);
    };
  }
};
