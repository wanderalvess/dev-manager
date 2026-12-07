import { ipcMain } from 'electron';
import path from 'path';
import type { McpElicitationRequest, McpServerConfig } from '../../../shared/mcpHub';
import { MCP_ELICITATION_EVENT } from '../../../shared/mcpHub';
import { McpClientService } from '../../services/mcp/McpClientService';
import { safeSend } from '../../utils/ipcSend';
import type { IpcContext } from '../ipcContext';

/** Jira e Zephyr via servidores MCP cadastrados no Hub. Canais: qa-mcp:* */
export function registerQaMcpHandlers(ctx: IpcContext): void {
  const { mainWindow, configService } = ctx;
  const service = new McpClientService(path.join(path.dirname(configService.getConfigFilePath()), 'mcp-servers.json'));

  // Confirmação que o servidor MCP pede (ex.: Zephyr antes de criar caso): a resposta volta pelo canal de resposta.
  const pending = new Map<string, (ok: boolean) => void>();
  service.setElicitationAsker((req: McpElicitationRequest) =>
    new Promise<boolean>((resolve) => {
      pending.set(req.requestId, resolve);
      safeSend(mainWindow, MCP_ELICITATION_EVENT, req);
    })
  );
  ipcMain.handle('qa-mcp:elicitation-answer', (_, requestId: string, ok: boolean) => {
    const done = pending.get(requestId);
    pending.delete(requestId);
    done?.(ok === true);
    return true;
  });

  ipcMain.handle('qa-mcp:list', () => service.list());
  ipcMain.handle('qa-mcp:save', (_, server: McpServerConfig) => service.save(server));
  ipcMain.handle('qa-mcp:remove', (_, id: string) => service.remove(id));
  ipcMain.handle('qa-mcp:tools', (_, id: string) => service.listTools(id));
  ipcMain.handle('qa-mcp:call', (_, id: string, name: string, args: Record<string, unknown>) => service.callTool(id, name, args ?? {}));
}
