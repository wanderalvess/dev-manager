import { ipcMain } from 'electron';
import path from 'path';
import { parseJiraIssueKey } from '../../../shared/jiraIssueVersions';
import { buildSuggestPrompt, parseSuggestedCases } from '../../../shared/zephyrCaseSuggestion';
import type { ZephyrCycleInput, ZephyrPublishInput, ZephyrTarget } from '../../../shared/zephyrCases';
import { runCopilotCli } from '../../services/copilotCli';
import type { EvidenceService } from '../../services/EvidenceService';
import type { McpClientService } from '../../services/mcp/McpClientService';
import { ZephyrCasesService } from '../../services/mcp/ZephyrCasesService';
import type { IpcContext } from '../ipcContext';

const SUGGEST_TIMEOUT_MS = 5 * 60_000;

/** Casos e ciclos do Zephyr pelo servidor MCP. Canais: zephyr-cases:* */
export function registerZephyrCasesHandlers(ctx: IpcContext, mcp: McpClientService): void {
  const service = new ZephyrCasesService(mcp, path.join(path.dirname(ctx.configService.getConfigFilePath()), 'zephyr-projetos'));
  ipcMain.handle('zephyr-cases:servers', () => service.servers());
  ipcMain.handle('zephyr-cases:project', (_, target: ZephyrTarget) => service.loadProject(target));
  ipcMain.handle('zephyr-cases:publish', (_, input: ZephyrPublishInput) => service.publish(input));
  ipcMain.handle('zephyr-cases:create-cycle', (_, input: ZephyrCycleInput) => service.createCycle(input));
}

/** Sugestão opcional de casos: lê a issue com o token do Jira do Hub e pede ao Copilot CLI, sem nenhuma ferramenta liberada. */
export function registerZephyrSuggestHandler(ctx: IpcContext, evidence: EvidenceService): void {
  ipcMain.handle('zephyr-cases:suggest', async (_, rawKey: unknown) => {
    const key = parseJiraIssueKey(String(rawKey ?? ''));
    if (!key) throw new Error('Informe a chave da issue (ex.: PROJ-1234) ou o link dela no Jira.');
    const res = await evidence.getIssueDetails(key);
    if (!res.success) throw new Error(res.error);
    const provider = ctx.configService.getSettings().llmProviders?.find((p) => p.provider === 'copilot-cli') ?? { id: 'copilot-cli', name: 'GitHub Copilot CLI', provider: 'copilot-cli' as const, model: 'auto', enabled: true };
    return parseSuggestedCases(await runCopilotCli(provider, [{ role: 'user', content: buildSuggestPrompt(res.issue) }], SUGGEST_TIMEOUT_MS));
  });
}
