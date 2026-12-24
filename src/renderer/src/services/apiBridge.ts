import { createBridgeDeps } from './webBridge/core';
import { createSystemApi } from './webBridge/system';
import { createEnvironmentApi } from './webBridge/environment';
import { createKarafApi } from './webBridge/karaf';
import { createKarafBundlesApi } from './webBridge/karafBundles';
import { createRoutine801Api } from './webBridge/routine801';
import { createDelphiApi } from './webBridge/delphi';
import { createKarafStreamApi } from './webBridge/karafStream';
import { createKarafInstallApi } from './webBridge/karafInstall';
import { createLocalWinthorApi } from './webBridge/localWinthor';
import { createDeployApi } from './webBridge/deploy';
import { createGitApi } from './webBridge/git';
import { createRoutinesApi } from './webBridge/routines';
import { createTerminalServersApi } from './webBridge/terminalServers';
import { createDocsApi } from './webBridge/docs';
import { createSettingsApi } from './webBridge/settings';
import { createFeedbackApi } from './webBridge/feedback';
import { createSupportTicketApi } from './webBridge/supportTicket';
import { createDatabaseApi } from './webBridge/database';
import { createContainersApi } from './webBridge/containers';
import { createWslApi } from './webBridge/wsl';
import { createLogsApi } from './webBridge/logs';
import { createApmApi } from './webBridge/apm';
import { createQualityApi } from './webBridge/quality';
import { createHttpClientApi } from './webBridge/httpClient';
import { createRemoteControlApi } from './webBridge/remoteControl';
import { createIntegrationApi } from './webBridge/integration';
import { createAuthLockoutApi } from './webBridge/authLockout';
import { createKnowledgeBaseApi } from './webBridge/knowledgeBase';
import { createTdnDocApi } from './webBridge/tdnDoc';
import { createApiScenarioApi } from './webBridge/apiScenario';
import { createScenarioHistoryApi } from './webBridge/scenarioHistory';
import { createEvidenceApi } from './webBridge/evidence';
import { createSpikeApi } from './webBridge/spike';
import { createRecordingApi } from './webBridge/recording';
import { createIssueRunApi } from './webBridge/issueRun';
import { createQaMcpApi } from './webBridge/qaMcp';
import { createAssistantConnectApi } from './webBridge/assistantConnect';
import { createTerminalApi } from './webBridge/terminal';
import { createWshUpdateApi } from './webBridge/wshUpdate';
import { createLocalDesktopApi } from './webBridge/localDesktop';
import { createLocalWtaApi } from './webBridge/localWta';
import { createLocalExtrasApi } from './webBridge/localExtras';
import { createTestCompleteApi } from './webBridge/testComplete';

export function initApiBridge() {
  if (typeof window === 'undefined') return;

  // Se já existe electronAPI injetado pelo Electron Desktop, não sobrescreve
  if (window.electronAPI) {
    console.log('[API Bridge] Executando em ambiente Electron Desktop nativo.');
    return;
  }

  console.log('[API Bridge] Inicializando Web Adapter (Modo Docker / Navegador)...');

  const deps = createBridgeDeps();
  // Marca para telas que precisam saber que não há IPC do Electron (ex.: console do container só com catálogo).
  (window as unknown as { __HUB_WEB_BRIDGE__?: boolean }).__HUB_WEB_BRIDGE__ = true;

  window.electronAPI = {
    ...createSystemApi(deps),
    ...createEnvironmentApi(deps),
    ...createKarafApi(deps),
    ...createKarafBundlesApi(deps),
    ...createRoutine801Api(deps),
    ...createDelphiApi(deps),
    ...createKarafStreamApi(deps),
    ...createKarafInstallApi(deps),
    ...createLocalWinthorApi(deps),
    ...createDeployApi(deps),
    ...createGitApi(deps),
    ...createRoutinesApi(deps),
    ...createTerminalServersApi(deps),
    ...createDocsApi(deps),
    ...createSettingsApi(deps),
    ...createFeedbackApi(deps),
    ...createSupportTicketApi(deps),
    ...createDatabaseApi(deps),
    ...createContainersApi(deps),
    ...createWslApi(deps),
    ...createLogsApi(deps),
    ...createApmApi(deps),
    ...createQualityApi(deps),
    ...createHttpClientApi(deps),
    ...createIntegrationApi(deps),
    ...createAuthLockoutApi(deps),
    ...createKnowledgeBaseApi(deps),
    ...createTdnDocApi(deps),
    ...createApiScenarioApi(deps),
    ...createScenarioHistoryApi(deps),
    ...createEvidenceApi(),
    ...createSpikeApi(),
    ...createRecordingApi(),
    ...createIssueRunApi(),
    ...createQaMcpApi(),
    ...createAssistantConnectApi(),
    ...createTerminalApi(deps),
    ...createWshUpdateApi(),
    ...createLocalWtaApi(),
    ...createLocalDesktopApi(),
    ...createLocalExtrasApi(),
    ...createTestCompleteApi(),
    ...createRemoteControlApi()
  };
}

/**
 * Instância exportada para conveniência de importação direta, apontando para a interface
 * `window.electronAPI`. Resolvida a cada acesso: no modo Web o bridge só é instalado por
 * `initApiBridge()`, que roda depois de este módulo ser avaliado (import em main.tsx) — capturar
 * o valor na carga deixaria `api` indefinido para sempre fora do Electron.
 */
export const api = new Proxy({} as typeof window.electronAPI, {
  get: (_target, prop) => (typeof window !== 'undefined' ? (window as any).electronAPI?.[prop] : undefined)
});

export const apiBridge = api;

