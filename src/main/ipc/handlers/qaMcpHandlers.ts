import { dialog, ipcMain } from 'electron';
import os from 'os';
import path from 'path';
import type { McpServerConfig } from '../../../shared/mcpHub';
import { MCP_ELICITATION_CLOSED_EVENT, MCP_ELICITATION_EVENT, sanitizeElicitationAnswer, type McpElicitationAnswer } from '../../../shared/mcpElicitation';
import { McpClientService } from '../../services/mcp/McpClientService';
import { openCopilotInteractive, runCopilotWithMcp } from '../../services/copilotCli';
import { safeSend } from '../../utils/ipcSend';
import type { IpcContext } from '../ipcContext';
import { registerZephyrCasesHandlers } from './zephyrCasesHandlers';

/** Jira e Zephyr via servidores MCP cadastrados no Hub. Canais: qa-mcp:* */
export function registerQaMcpHandlers(ctx: IpcContext): void {
  const { mainWindow, configService } = ctx;
  const service = new McpClientService(path.join(path.dirname(configService.getConfigFilePath()), 'mcp-servers.json'));

  // Confirmação que o servidor MCP pede (ex.: Zephyr antes de criar caso): a resposta volta pelo canal de resposta.
  const pending = new Map<string, (answer: McpElicitationAnswer) => void>();
  service.setElicitationAsker((req, signal) =>
    new Promise<McpElicitationAnswer>((resolve) => {
      if (signal.aborted) return resolve({ action: 'cancel' });
      const onAbort = () => {
        pending.delete(req.requestId);
        safeSend(mainWindow, MCP_ELICITATION_CLOSED_EVENT, req.requestId);
        resolve({ action: 'cancel' });
      };
      signal.addEventListener('abort', onAbort, { once: true });
      pending.set(req.requestId, (answer) => {
        signal.removeEventListener('abort', onAbort);
        resolve(answer);
      });
      safeSend(mainWindow, MCP_ELICITATION_EVENT, req);
    })
  );
  // Falso = o pedido já tinha expirado: a tela avisa que a resposta não valeu.
  ipcMain.handle('qa-mcp:elicitation-answer', (_, requestId: string, answer: unknown) => {
    const done = pending.get(requestId);
    pending.delete(requestId);
    done?.(sanitizeElicitationAnswer(answer));
    return !!done;
  });

  registerZephyrCasesHandlers(ctx, service);

  ipcMain.handle('qa-mcp:list', () => service.list());

  // Abre o Copilot interativo numa janela própria: as confirmações do Zephyr são respondidas ali.
  ipcMain.handle('qa-mcp:open-interactive', (_, prompt: string, serverIds: string[]): { success: boolean; error?: string } => {
    try {
      const servers = service.configsFor(serverIds ?? []);
      const provider = configService.getSettings().llmProviders?.find((p) => p.provider === 'copilot-cli') ?? { id: 'copilot-cli', name: 'GitHub Copilot CLI', provider: 'copilot-cli' as const, model: 'auto', enabled: true };
      openCopilotInteractive(provider, String(prompt ?? ''), servers);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : String(err) };
    }
  });

  // Executa o prompt pelo Copilot CLI, usando as tools dos servidores escolhidos (Jira, Zephyr…).
  ipcMain.handle('qa-mcp:run', async (_, prompt: string, serverIds: string[]): Promise<{ success: boolean; text: string; error?: string }> => {
    try {
      const servers = service.configsFor(serverIds ?? []);
      const provider = configService.getSettings().llmProviders?.find((p) => p.provider === 'copilot-cli') ?? { id: 'copilot-cli', name: 'GitHub Copilot CLI', provider: 'copilot-cli' as const, model: 'auto', enabled: true };
      const text = await runCopilotWithMcp(provider, String(prompt ?? ''), servers, 10 * 60_000);
      return { success: true, text };
    } catch (err) {
      return { success: false, text: '', error: err instanceof Error ? err.message : String(err) };
    }
  });
  // Importação: detecta os mcp.json da máquina; se não houver, o usuário escolhe o arquivo ou cadastra à mão.
  ipcMain.handle('qa-mcp:detect', () => service.detectImportCandidates(os.homedir(), process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming')));
  ipcMain.handle('qa-mcp:import', (_, file: string) => service.importFile(file));
  ipcMain.handle('qa-mcp:pick-and-import', async () => {
    const res = await dialog.showOpenDialog(mainWindow, { title: 'Escolha o mcp.json', properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json'] }] });
    if (res.canceled || !res.filePaths[0]) return null;
    return service.importFile(res.filePaths[0]);
  });
  ipcMain.handle('qa-mcp:save', (_, server: McpServerConfig) => service.save(server));
  ipcMain.handle('qa-mcp:remove', (_, id: string) => service.remove(id));
  ipcMain.handle('qa-mcp:tools', (_, id: string) => service.listTools(id));
  ipcMain.handle('qa-mcp:call', (_, id: string, name: string, args: Record<string, unknown>) => service.callTool(id, name, args ?? {}));
}
