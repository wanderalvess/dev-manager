import { ipcRenderer } from 'electron';
import type { AssistantConnectResult, AssistantConnectState, AssistantId } from '../shared/assistantConnect';

/** Registro do MCP do Hub nos assistentes de IA. Canais assistant-connect:* */
export const assistantConnectApi = {
  assistantConnectState: (): Promise<AssistantConnectState> => ipcRenderer.invoke('assistant-connect:state'),
  assistantConnect: (id: AssistantId, readOnly: boolean): Promise<AssistantConnectResult> => ipcRenderer.invoke('assistant-connect:connect', id, readOnly)
};
