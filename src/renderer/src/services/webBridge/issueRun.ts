import type { ElectronAPI } from '../../../../preload/index';

const desktopOnly = () => Promise.reject(new Error('O fluxo Testar pela issue está disponível apenas no app desktop.'));

/** O fluxo depende das evidências (captura de tela e disco local): no modo web os canais só recusam com uma mensagem clara. */
export function createIssueRunApi() {
  return {
    issueRunList: () => Promise.resolve([]),
    issueRunCreate: desktopOnly,
    issueRunGet: desktopOnly,
    issueRunDelete: desktopOnly,
    issueRunUpdate: desktopOnly,
    issueRunCheckAccess: desktopOnly,
    issueRunLoadCases: desktopOnly,
    issueRunAddCases: desktopOnly,
    issueRunSelectCases: desktopOnly,
    issueRunStart: desktopOnly,
    issueRunRefresh: desktopOnly,
    issueRunSendPreview: desktopOnly,
    issueRunSend: desktopOnly
  } satisfies Partial<ElectronAPI>;
}
