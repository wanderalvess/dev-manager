import path from 'path';
import { ipcMain, net } from 'electron';
import { isValidIssueRunId, ISSUE_RUN_STAGES, type IssueRunPatch, type IssueRunSendInput, type IssueRunStage, type IssueRunVersion } from '../../../shared/issueRun';
import { AzurePipelineService } from '../../services/AzurePipelineService';
import type { EvidenceService } from '../../services/EvidenceService';
import { IssueRunAccessService } from '../../services/issueRun/IssueRunAccessService';
import { IssueRunPublishService } from '../../services/issueRun/IssueRunPublishService';
import { IssueRunService } from '../../services/issueRun/IssueRunService';
import { IssueRunStore } from '../../services/issueRun/IssueRunStore';
import type { IpcContext } from '../ipcContext';

const text = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);
const keys = (v: unknown): string[] => (Array.isArray(v) ? v.filter((k): k is string => typeof k === 'string') : []);

/** Só o que a tela pode mudar entra: o resto do fluxo é do serviço. */
function sanitizePatch(raw: unknown): IssueRunPatch {
  const p = (raw ?? {}) as Record<string, unknown>;
  const patch: IssueRunPatch = {};
  if (ISSUE_RUN_STAGES.includes(p.stage as IssueRunStage)) patch.stage = p.stage as IssueRunStage;
  if (typeof p.tester === 'string') patch.tester = p.tester;
  if (typeof p.cycleKey === 'string') patch.cycleKey = p.cycleKey;
  if (p.version === null) patch.version = null;
  else if (p.version && typeof p.version === 'object') {
    const v = p.version as Record<string, unknown>;
    if (typeof v.version === 'string') {
      patch.version = {
        version: v.version,
        ...(typeof v.routine === 'string' ? { routine: v.routine } : {}),
        ...(['master', 'develop', 'support', 'release'].includes(String(v.branch)) ? { branch: v.branch as IssueRunVersion['branch'] } : {}),
        ...(typeof v.source === 'string' ? { source: v.source } : {}),
        ...(typeof v.installedAt === 'string' ? { installedAt: v.installedAt } : {}),
        ...(v.skipped === true ? { skipped: true } : {})
      };
    }
  }
  return patch;
}

/** Fluxo guiado "Testar pela issue". Canais: issue-run:*. Usa o EvidenceService do módulo Evidências. */
export function registerIssueRunHandlers(ctx: IpcContext, evidence: EvidenceService): void {
  const { configService } = ctx;
  const store = new IssueRunStore(path.join(path.dirname(configService.getConfigFilePath()), 'issue-runs'));
  const runs = new IssueRunService({ store, evidence });
  const publisher = new IssueRunPublishService({ store, evidence });
  const pipelines = new AzurePipelineService(configService);
  const access = new IssueRunAccessService({
    getSettings: () => configService.getSettings(),
    // `net.fetch` usa o proxy e a CA da empresa, como o resto das chamadas ao Jira
    fetchImpl: ((input: string, init?: RequestInit) => net.fetch(input, init)) as typeof fetch,
    readZephyrCases: (issueKey) => evidence.fetchZephyrIssueCases(issueKey),
    findAzurePipeline: (target, name) => pipelines.findPipeline(target, name)
  });

  const requireId = (id: unknown): string => {
    if (!isValidIssueRunId(id)) throw new Error('Fluxo inválido.');
    return id;
  };

  ipcMain.handle('issue-run:list', () => runs.list());
  ipcMain.handle('issue-run:create', (_, input: unknown) => {
    const v = (input ?? {}) as { issue?: unknown; tester?: unknown };
    return runs.create({ issue: text(v.issue) ?? '', tester: text(v.tester) });
  });
  ipcMain.handle('issue-run:get', (_, id: unknown) => runs.get(requireId(id)));
  ipcMain.handle('issue-run:delete', (_, id: unknown) => {
    runs.delete(requireId(id));
    return true;
  });
  ipcMain.handle('issue-run:update', (_, id: unknown, patch: unknown) => runs.update(requireId(id), sanitizePatch(patch)));
  ipcMain.handle('issue-run:check-access', (_, id: unknown) => access.check(runs.get(requireId(id)).issueKey));
  ipcMain.handle('issue-run:load-cases', (_, id: unknown) => runs.loadCases(requireId(id)));
  ipcMain.handle('issue-run:add-cases', (_, id: unknown, caseKeys: unknown) => runs.addCases(requireId(id), keys(caseKeys)));
  ipcMain.handle('issue-run:select-cases', (_, id: unknown, caseKeys: unknown) => runs.selectCases(requireId(id), keys(caseKeys)));
  ipcMain.handle('issue-run:start', (_, id: unknown) => runs.start(requireId(id)));
  ipcMain.handle('issue-run:refresh', (_, id: unknown) => runs.refresh(requireId(id)));
  ipcMain.handle('issue-run:send-preview', (_, id: unknown) => publisher.preview(requireId(id)));
  ipcMain.handle('issue-run:send', (_, id: unknown, input: unknown) => {
    const v = (input ?? {}) as Record<string, unknown>;
    const clean: IssueRunSendInput = { confirmed: v.confirmed === true, zephyr: v.zephyr === true, jira: v.jira === true, includeVideos: v.includeVideos === true };
    return publisher.send(requireId(id), clean);
  });
}
