import type { AssistantConnectResult, AssistantConnectState } from '../../../../shared/assistantConnect';

const DESKTOP_ONLY = 'Disponível só no app desktop: o Hub precisa gravar na máquina onde o assistente roda.';

export function createAssistantConnectApi() {
  return {
    assistantConnectState: (): Promise<AssistantConnectState> => Promise.resolve({ unavailable: DESKTOP_ONLY, targets: [] }),
    assistantConnect: (): Promise<AssistantConnectResult> => Promise.resolve({ success: false, tools: 0, error: DESKTOP_ONLY })
  };
}
