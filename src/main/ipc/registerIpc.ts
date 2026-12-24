import { ipcMain } from 'electron';
import type { IpcContext } from './ipcContext';
import { installIpcUsageTracking } from './usageTracking';
import { registerUsageHandlers } from './handlers/usageHandlers';
import { registerFeedbackHandlers } from './handlers/feedbackHandlers';
import { registerSupportTicketHandlers } from './handlers/supportTicketHandlers';
import { registerUsageReportHandlers } from './handlers/usageReportHandlers';
import { registerSystemHandlers } from './handlers/systemHandlers';
import { registerEnvironmentHandlers } from './handlers/environmentHandlers';
import { registerKarafHandlers } from './handlers/karafHandlers';
import { registerRoutine801Handlers } from './handlers/routine801Handlers';
import { registerDelphiHandlers } from './handlers/delphiHandlers';
import { registerDeployHandlers } from './handlers/deployHandlers';
import { registerGitHandlers } from './handlers/gitHandlers';
import { registerRoutinesHandlers } from './handlers/routinesHandlers';
import { registerDocsHandlers } from './handlers/docsHandlers';
import { registerLlmHandlers } from './handlers/llmHandlers';
import { registerSettingsHandlers } from './handlers/settingsHandlers';
import { registerDatabaseHandlers } from './handlers/databaseHandlers';
import { registerWslHandlers } from './handlers/wslHandlers';
import { registerWshUpdateHandlers } from './handlers/wshUpdateHandlers';
import { registerLocalDesktopHandlers } from './handlers/localDesktopHandlers';
import { registerLocalWtaHandlers } from './handlers/localWtaHandlers';
import { registerLocalExtrasHandlers } from './handlers/localExtrasHandlers';
import { registerContainerHandlers } from './handlers/containersHandlers';
import { registerNetworkHandlers } from './handlers/networkHandlers';
import { registerLogsHandlers } from './handlers/logsHandlers';
import { registerUpdateHandlers } from './handlers/updateHandlers';
import { registerApmHandlers } from './handlers/apmHandlers';
import { registerQualityHandlers } from './handlers/qualityHandlers';
import { registerHttpClientHandlers } from './handlers/httpClientHandlers';
import { registerRemoteControlHandlers } from './handlers/remoteControlHandlers';
import { registerIntegrationHandlers } from './handlers/integrationHandlers';
import { registerAuthLockoutHandlers } from './handlers/authLockoutHandlers';
import { registerTdnDocHandlers } from './handlers/tdnDocHandlers';
import { registerKnowledgeBaseHandlers } from './handlers/knowledgeBaseHandlers';
import { registerApiScenarioHandlers } from './handlers/apiScenarioHandlers';
import { registerScenarioHistoryHandlers } from './handlers/scenarioHistoryHandlers';
import { registerEvidenceHandlers } from './handlers/evidenceHandlers';
import { registerQaMcpHandlers } from './handlers/qaMcpHandlers';
import { registerAssistantConnectHandlers } from './handlers/assistantConnectHandlers';
import { registerTerminalHandlers } from './handlers/terminalHandlers';
import { registerTestCompleteHandlers } from './handlers/testCompleteHandlers';
import { registerTerminalServersHandlers } from './handlers/terminalServersHandlers';
import { registerRdpSessionHandlers } from './handlers/rdpSessionHandlers';

export type { IpcContext } from './ipcContext';

/** Registra todos os canais IPC do app; cada grupo vive em `handlers/` e recebe o mesmo contexto. */
export function registerIpcHandlers(ctx: IpcContext): void {
  // As ações rastreadas (usageActions.ts) passam pelas métricas de uso; a interceptação vale só durante o registro.
  const restoreIpc = installIpcUsageTracking(ipcMain, ctx.usageMetricsService);
  try {
    registerSystemHandlers(ctx);
    registerEnvironmentHandlers(ctx);
    registerKarafHandlers(ctx);
    registerRoutine801Handlers(ctx);
    registerDelphiHandlers(ctx);
    registerDeployHandlers(ctx);
    registerGitHandlers(ctx);
    registerRoutinesHandlers(ctx);
    registerDocsHandlers(ctx);
    registerLlmHandlers(ctx);
    registerSettingsHandlers(ctx);
    registerDatabaseHandlers(ctx);
    registerWslHandlers(ctx);
    registerWshUpdateHandlers(ctx);
    registerLocalWtaHandlers(ctx);
    registerLocalDesktopHandlers(ctx);
    registerLocalExtrasHandlers(ctx);
    registerContainerHandlers(ctx);
    registerNetworkHandlers(ctx);
    registerLogsHandlers(ctx);
    registerUpdateHandlers(ctx);
    registerApmHandlers(ctx);
    registerQualityHandlers(ctx);
    registerHttpClientHandlers(ctx);
    registerUsageHandlers(ctx);
    registerFeedbackHandlers(ctx);
    registerSupportTicketHandlers(ctx);
    registerUsageReportHandlers(ctx);
    registerRemoteControlHandlers(ctx);
    registerIntegrationHandlers(ctx);
    registerAuthLockoutHandlers(ctx);
    registerKnowledgeBaseHandlers(ctx);
    registerTdnDocHandlers(ctx);
    registerApiScenarioHandlers(ctx);
    registerScenarioHistoryHandlers(ctx);
    registerEvidenceHandlers(ctx);
    registerQaMcpHandlers(ctx);
    registerAssistantConnectHandlers();
    registerTerminalServersHandlers(ctx);
    registerRdpSessionHandlers(ctx);
    registerTerminalHandlers(ctx);
    registerTestCompleteHandlers(ctx);
  } finally {
    restoreIpc();
  }
}
