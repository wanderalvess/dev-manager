/** Registro do MCP do Hub nos assistentes de IA da máquina. Tipos e textos, sem Node/Electron. */

export type AssistantId = 'vscode' | 'vscode-insiders' | 'intellij' | 'claude-code';

/** `different`: há um "hub-manager", mas ele não aponta para esta instalação. `unreadable`: o arquivo não é um JSON válido. */
export type AssistantStatus = 'absent' | 'connected' | 'different' | 'unreadable';

export interface AssistantTarget {
  id: AssistantId;
  label: string;
  file: string;
  status: AssistantStatus;
  readOnly: boolean;
  /** Outros nomes que também iniciam o MCP do Hub: as ferramentas apareceriam repetidas. */
  duplicates: string[];
}

export interface AssistantConnectState {
  /** Por que não dá para conectar daqui (versão portátil, desenvolvimento, web). */
  unavailable?: string;
  targets: AssistantTarget[];
}

export interface AssistantConnectResult {
  success: boolean;
  tools: number;
  error?: string;
}

/** O que falta fazer no programa depois de gravar o registro. */
export const ASSISTANT_NEXT_STEP: Record<AssistantId, string> = {
  vscode: 'No VS Code, Ctrl+Shift+P, MCP: List Servers, hub-manager, Start. Depois abra uma conversa nova no modo Agent.',
  'vscode-insiders': 'No VS Code Insiders, Ctrl+Shift+P, MCP: List Servers, hub-manager, Start. Depois abra uma conversa nova no modo Agent.',
  intellij: 'Reinicie o IntelliJ e abra uma conversa nova do Copilot no modo Agent.',
  'claude-code': 'Abra uma sessão nova do Claude Code e confira com /mcp.'
};
