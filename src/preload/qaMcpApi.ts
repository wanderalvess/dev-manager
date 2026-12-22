import { ipcRenderer } from 'electron';
import { MCP_ELICITATION_CLOSED_EVENT, MCP_ELICITATION_EVENT, type McpElicitationAnswer, type McpElicitationRequest } from '../shared/mcpElicitation';
import { zephyrCasesApi } from './zephyrCasesApi';
import { type McpCallResult, type McpImportCandidate, type McpServerConfig, type McpServerView, type McpToolsResult } from '../shared/mcpHub';

/** Servidores MCP do Hub (Jira/Zephyr). Canais qa-mcp:* */
export const qaMcpApi = {
  ...zephyrCasesApi,
  qaMcpList: (): Promise<McpServerView[]> => ipcRenderer.invoke('qa-mcp:list'),
  qaMcpSave: (server: McpServerConfig): Promise<McpServerView[]> => ipcRenderer.invoke('qa-mcp:save', server),
  qaMcpRemove: (id: string): Promise<McpServerView[]> => ipcRenderer.invoke('qa-mcp:remove', id),
  qaMcpDetect: (): Promise<McpImportCandidate[]> => ipcRenderer.invoke('qa-mcp:detect'),
  qaMcpOpenInteractive: (prompt: string, serverIds: string[]): Promise<{ success: boolean; error?: string }> => ipcRenderer.invoke('qa-mcp:open-interactive', prompt, serverIds),
  qaMcpRun:(prompt: string, serverIds: string[]): Promise<{ success: boolean; text: string; error?: string }> => ipcRenderer.invoke('qa-mcp:run', prompt, serverIds),
  qaMcpImport: (file: string): Promise<McpServerView[]> => ipcRenderer.invoke('qa-mcp:import', file),
  qaMcpPickAndImport: (): Promise<McpServerView[] | null> => ipcRenderer.invoke('qa-mcp:pick-and-import'),
  qaMcpTools: (id: string): Promise<McpToolsResult> => ipcRenderer.invoke('qa-mcp:tools', id),
  qaMcpCall: (id: string, name: string, args: Record<string, unknown>): Promise<McpCallResult> => ipcRenderer.invoke('qa-mcp:call', id, name, args),
  qaMcpAnswerElicitation: (requestId: string, answer: McpElicitationAnswer): Promise<boolean> => ipcRenderer.invoke('qa-mcp:elicitation-answer', requestId, answer),
  onQaMcpElicitation: (callback: (req: McpElicitationRequest) => void): (() => void) => {
    const listener = (_: unknown, req: McpElicitationRequest) => callback(req);
    ipcRenderer.on(MCP_ELICITATION_EVENT, listener);
    return () => ipcRenderer.removeListener(MCP_ELICITATION_EVENT, listener);
  },
  onQaMcpElicitationClosed: (callback: (requestId: string) => void): (() => void) => {
    const listener = (_: unknown, requestId: string) => callback(requestId);
    ipcRenderer.on(MCP_ELICITATION_CLOSED_EVENT, listener);
    return () => ipcRenderer.removeListener(MCP_ELICITATION_CLOSED_EVENT, listener);
  }
};
