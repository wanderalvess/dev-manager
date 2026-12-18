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
} from '../../../../shared/knowledgeBaseTypes';
import type { KbAskParams } from '../../../../main/services/kb/KnowledgeBaseClient';
import type { KbImportProgress, KbImportSummary } from '../../../../main/services/kb/KnowledgeBaseImportService';
import type { KbEmbeddingsProgress, KbStatus } from '../../../../main/services/kb/KnowledgeBaseService';
import type { EmbeddingSyncResult } from '../../../../main/services/kb/KnowledgeBaseEmbeddingSync';
import type { ElectronAPI } from '../../../../preload/index';
import type { BridgeDeps } from './core';

/** Adaptador web (REST/WebSocket) dos canais kb:* (Base de Conhecimento compartilhada). */
export function createKnowledgeBaseApi({ apiFetch, wsManager }: BridgeDeps) {
  const post = <T>(url: string, body: unknown) => apiFetch<T>(url, { method: 'POST', body: JSON.stringify(body) });
  return {
    kbStatus: () => apiFetch<KbStatus>('/api/knowledge-base/status'),
    kbSearch: (request: KbSearchRequest) => post<KbSearchResponse>('/api/knowledge-base/search', request),
    kbAsk: (params: KbAskParams) => post<KbAskResponse>('/api/knowledge-base/ask', params),
    kbChat: (request: KbChatRequest) => post<KbChatResponse>('/api/knowledge-base/chat', request),
    kbTestCopilot: () => post<{ ok: true; reply: string }>('/api/knowledge-base/test-copilot', {}),
    kbDivergences: (module?: string, limit?: number) => {
      const q = new URLSearchParams();
      if (module) q.set('module', module);
      if (limit) q.set('limit', String(limit));
      const qs = q.toString();
      return apiFetch<KbDivergenceReport>(`/api/knowledge-base/divergences${qs ? `?${qs}` : ''}`);
    },
    kbRelatedLinks: () => apiFetch<KbRelatedLinks>('/api/knowledge-base/related-links'),
    kbSetRelatedLinks: (code: string, tdnIds: string[]) =>
      post<KbRelatedLinks>('/api/knowledge-base/related-links', { code, tdnIds }),
    kbScanCode: (projectPath: string, module?: string) => post<KbCodeScan>('/api/knowledge-base/scan-code', { projectPath, module }),
    kbScanCodeFolder: (folderPath: string, module?: string) => post<KbCodeScan>('/api/knowledge-base/scan-code-folder', { folderPath, module }),
    kbDetectOpenWiki: (projectPath: string) => post<KbOpenWikiInfo | null>('/api/knowledge-base/detect-openwiki', { projectPath }),
    kbPublishCode: (scanId: string, ids: string[], overrides?: Record<string, string>) =>
      post<KbPublishCodeResult>('/api/knowledge-base/publish-code', { scanId, ids, overrides }),
    kbImport: (version?: string) => post<KbImportSummary>('/api/knowledge-base/import', { version }),
    kbSyncEmbeddings: () => post<EmbeddingSyncResult>('/api/knowledge-base/sync-embeddings', {}),
    onKbEmbeddingsProgress: (callback: (progress: KbEmbeddingsProgress) => void) =>
      wsManager.subscribe('kb:embeddings-progress', callback),
    onKbImportProgress: (callback: (progress: KbImportProgress) => void) =>
      wsManager.subscribe('kb:import-progress', callback)
  } satisfies Partial<ElectronAPI>;
}
