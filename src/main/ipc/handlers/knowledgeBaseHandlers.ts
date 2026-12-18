import { ipcMain } from 'electron';
import type { KbChatRequest, KbSearchRequest } from '../../../shared/knowledgeBaseTypes';
import type { KbAskParams } from '../../services/kb/KnowledgeBaseClient';
import { safeSend } from '../../utils/ipcSend';
import type { IpcContext } from '../ipcContext';

/** Base de Conhecimento compartilhada (Agile Space). Canais: kb:* */
export function registerKnowledgeBaseHandlers(ctx: IpcContext): void {
  const { mainWindow, knowledgeBaseService } = ctx;

  ipcMain.handle('kb:status', () => knowledgeBaseService.getStatus());
  ipcMain.handle('kb:search', (_, request: KbSearchRequest) => knowledgeBaseService.search(request));
  ipcMain.handle('kb:ask', (_, params: KbAskParams) => knowledgeBaseService.ask(params));
  ipcMain.handle('kb:chat', (_, request: KbChatRequest) => knowledgeBaseService.chat(request));
  ipcMain.handle('kb:test-copilot', () => knowledgeBaseService.testCopilot());
  ipcMain.handle('kb:divergences', (_, module?: string, limit?: number) =>
    knowledgeBaseService.divergences(module, limit)
  );
  ipcMain.handle('kb:related-links', () => knowledgeBaseService.getRelatedLinks());
  ipcMain.handle('kb:set-related-links', (_, code: string, tdnIds: string[]) =>
    knowledgeBaseService.setRelatedLinks(code, tdnIds)
  );
  ipcMain.handle('kb:scan-code', (_, projectPath: string, module?: string) => knowledgeBaseService.scanCode(projectPath, module));
  ipcMain.handle('kb:scan-code-folder', (_, folderPath: string, module?: string) => knowledgeBaseService.scanCodeFolder(folderPath, module));
  ipcMain.handle('kb:detect-openwiki', (_, projectPath: string) => knowledgeBaseService.detectOpenWiki(projectPath));
  ipcMain.handle('kb:publish-code', (_, scanId: string, ids: string[], overrides?: Record<string, string>) =>
    knowledgeBaseService.publishCode(scanId, ids, overrides));
  ipcMain.handle('kb:sync-embeddings', () =>
    knowledgeBaseService.syncEmbeddings({
      downloadModel: true,
      onProgress: (progress) => safeSend(mainWindow, 'kb:embeddings-progress', progress)
    })
  );
  ipcMain.handle('kb:import', (_, version?: string) =>
    knowledgeBaseService.importFolder({
      version,
      onProgress: (progress) => safeSend(mainWindow, 'kb:import-progress', progress)
    })
  );
}
