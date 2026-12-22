import { ipcMain, net } from 'electron';
import { TdnDocService } from '../../services/TdnDocService';
import type { IpcContext } from '../ipcContext';

/** Documentação do TDN a partir de uma issue. Canal: tdn-doc:draft */
export function registerTdnDocHandlers({ configService, llmService }: IpcContext): void {
  const service = new TdnDocService({
    getSettings: () => configService.getSettings(),
    fetchImpl: ((input: string, init?: RequestInit) => net.fetch(input, init)) as typeof fetch,
    llm: llmService
  });
  ipcMain.handle('tdn-doc:draft', (_, issueKey: unknown) => service.draft(issueKey));
}
