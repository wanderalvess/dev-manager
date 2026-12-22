import { ipcRenderer } from 'electron';
import type { ZephyrCycleInput, ZephyrProjectInfo, ZephyrPublishInput, ZephyrPublishResult, ZephyrServerOption, ZephyrSuggestedCase, ZephyrTarget } from '../shared/zephyrCases';

/** Publicar casos e ciclos no Zephyr pelo servidor MCP. Canais zephyr-cases:* */
export const zephyrCasesApi = {
  zephyrCasesServers: (): Promise<ZephyrServerOption[]> => ipcRenderer.invoke('zephyr-cases:servers'),
  zephyrCasesProject: (target: ZephyrTarget): Promise<ZephyrProjectInfo> => ipcRenderer.invoke('zephyr-cases:project', target),
  zephyrCasesPublish: (input: ZephyrPublishInput): Promise<ZephyrPublishResult> => ipcRenderer.invoke('zephyr-cases:publish', input),
  zephyrCasesCreateCycle: (input: ZephyrCycleInput): Promise<{ key: string; warnings: string[] }> => ipcRenderer.invoke('zephyr-cases:create-cycle', input),
  zephyrCasesSuggest: (issueKey: string): Promise<ZephyrSuggestedCase[]> => ipcRenderer.invoke('zephyr-cases:suggest', issueKey)
};
