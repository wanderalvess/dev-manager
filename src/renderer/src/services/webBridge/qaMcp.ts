import type { ZephyrServerOption } from '../../../../shared/zephyrCases';
import type { McpCallResult, McpServerView, McpToolsResult } from '../../../../shared/mcpHub';

const zephyrDesktopOnly = () => Promise.reject(new Error('Publicar no Zephyr pelo MCP está disponível apenas no app desktop.'));
const desktopOnly = () => Promise.reject(new Error('Servidores MCP do Jira/Zephyr estão disponíveis apenas no app desktop.'));

/** Servidores MCP rodam no processo do app desktop; no modo web os canais só recusam com uma mensagem clara. */
export function createQaMcpApi() {
  return {
    qaMcpList: (): Promise<McpServerView[]> => Promise.resolve([]),
    qaMcpSave: desktopOnly,
    qaMcpRemove: desktopOnly,
    qaMcpDetect: () => Promise.resolve([]),
    qaMcpOpenInteractive: () => Promise.resolve({ success: false, error: 'Disponível apenas no app desktop (Windows).' }),
    qaMcpRun:() => Promise.resolve({ success: false, text: '', error: 'Envio pelo MCP está disponível apenas no app desktop.' }),
    qaMcpImport: desktopOnly,
    qaMcpPickAndImport: desktopOnly,
    qaMcpTools: (): Promise<McpToolsResult> => Promise.resolve({ success: false, tools: [], error: 'Disponível apenas no app desktop.' }),
    qaMcpCall: (): Promise<McpCallResult> => Promise.resolve({ success: false, text: '', error: 'Disponível apenas no app desktop.' }),
    qaMcpAnswerElicitation: () => Promise.resolve(false),
    onQaMcpElicitation: () => () => undefined,
    onQaMcpElicitationClosed: () => () => undefined,
    zephyrCasesServers: (): Promise<ZephyrServerOption[]> => Promise.resolve([]),
    zephyrCasesProject: zephyrDesktopOnly,
    zephyrCasesPublish: zephyrDesktopOnly,
    zephyrCasesCreateCycle: zephyrDesktopOnly,
    zephyrCasesSuggest: zephyrDesktopOnly
  };
}
