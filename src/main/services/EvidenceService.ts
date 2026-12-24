import { CYCLE_CASES_MAX, type EvidenceCaseStep, type ZephyrCaseImport, type ZephyrCycleImport, type ZephyrCycleImportResult } from '../../shared/evidenceCaseSteps';
import type { ZephyrPublishResult } from '../../shared/evidenceZephyrAttachments';
import type { ZephyrIssueCases } from '../../shared/zephyrIssueCases';
import type { EvidenceReportOptions } from '../../shared/evidenceReportOptions';
import type {
  EvidenceAction,
  EvidenceBlockInput,
  EvidenceJiraIssue,
  EvidenceJiraPreview,
  EvidenceJiraResult,
  EvidenceMarker,
  EvidenceMoveDirection,
  EvidenceReportFiles,
  EvidenceReportLayout,
  EvidenceSession,
  EvidenceSessionInput,
  EvidenceSessionListItem,
  EvidenceStep
} from '../../shared/evidenceTypes';
import { EvidenceBlockService } from './evidence/blockService';
import type { EvidenceServiceDeps } from './evidence/dependencies';
import { EvidenceJiraService, type JiraIssueUpload } from './evidence/jiraService';
import { EvidenceMediaService } from './evidence/mediaService';
import { EvidenceReportService } from './evidence/reportService';
import { EvidenceSessionStore } from './evidence/sessionStore';
import { EvidenceStepService } from './evidence/stepService';
import { EvidenceZephyrService } from './evidence/zephyrService';
import { EvidenceBugService } from './evidence/bugService';
import type { EvidenceBugContext, EvidenceBugInput, EvidenceBugResult } from '../../shared/evidenceBug';

import { SpikeService } from './evidence/spikeService';

export type { EvidenceServiceDeps } from './evidence/dependencies';

export class EvidenceService {
  private readonly sessions: EvidenceSessionStore;
  private readonly steps: EvidenceStepService;
  private readonly blocks: EvidenceBlockService;
  private readonly media: EvidenceMediaService;
  private readonly reports: EvidenceReportService;
  private readonly zephyr: EvidenceZephyrService;
  private readonly jira: EvidenceJiraService;
  private readonly bugs: EvidenceBugService;
  /** Documento de Spike: vive ao lado da sessão, em `spike.json`. */
  readonly spike: SpikeService;

  constructor(private readonly deps: EvidenceServiceDeps) {
    this.sessions = new EvidenceSessionStore(this.deps);
    this.media = new EvidenceMediaService(this.sessions, this.deps);
    this.steps = new EvidenceStepService(this.sessions, this.media, this.deps);
    this.blocks = new EvidenceBlockService(this.sessions, this.deps);
    this.reports = new EvidenceReportService(this.sessions, this.deps);
    this.zephyr = new EvidenceZephyrService(this.sessions, this.deps);
    this.jira = new EvidenceJiraService(this.sessions, this.reports, this.deps);
    this.bugs = new EvidenceBugService(this.sessions, this.deps);
    this.spike = new SpikeService(this.sessions, this.deps, {
      lookupIssue: (key) => this.jira.lookupIssue(key),
      attachAndComment: (key, opts) => this.jira.attachAndComment(key, opts)
    });
  }

  bugContext(parentKey: string, typeId?: string): Promise<EvidenceBugContext> { return this.bugs.context(parentKey, typeId); }
  createBug(id: string, input: EvidenceBugInput): Promise<EvidenceBugResult> { return this.bugs.create(id, input); }
  getRootDir(): string { return this.sessions.getRootDir(); }
  getSessionDir(id: string): string { return this.sessions.getSessionDir(id); }
  createSession(input: EvidenceSessionInput): EvidenceSession { return this.sessions.createSession(input); }
  get(id: string): EvidenceSession { return this.sessions.get(id); }
  list(): EvidenceSessionListItem[] { return this.sessions.list(); }
  addStep(id: string, png: Buffer | null, title?: string, extra?: { actions?: EvidenceAction[]; marker?: EvidenceMarker; expected?: string; testData?: string; zephyrIndex?: number }): EvidenceSession {
    return this.steps.addStep(id, png, title, extra);
  }
  async fetchZephyrCaseSteps(caseKey: string): Promise<ZephyrCaseImport> {
    return this.zephyr.fetchZephyrCaseSteps(caseKey);
  }
  async fetchZephyrCycle(cycleKey: string): Promise<ZephyrCycleImport> {
    return this.zephyr.fetchZephyrCycle(cycleKey);
  }
  async fetchZephyrIssueCases(issueKey: string): Promise<ZephyrIssueCases> {
    return this.zephyr.fetchZephyrIssueCases(issueKey);
  }
  /**
   * Importa os casos de um ciclo: uma evidência de QA por caso (tarefa = caso, ciclo guardado para publicar),
   * com nome, objetivo, pré-condição e passos do Zephyr. Um caso com erro não interrompe os outros.
   */
  async importZephyrCycle(
    cycleKey: string,
    caseKeys: readonly string[],
    base: { tester?: string; environment?: string } = {}
  ): Promise<ZephyrCycleImportResult> {
    const cycle = await this.zephyr.fetchZephyrCycle(cycleKey);
    const wanted = caseKeys.length ? cycle.caseKeys.filter((k) => caseKeys.map((c) => c.trim().toUpperCase()).includes(k)) : cycle.caseKeys;
    return { cycleKey: cycle.key, ...(await this.importZephyrCases(wanted, base, cycle.key)) };
  }
  /** Uma evidência de QA por caso marcado dos vinculados à issue. O ciclo fica para o QA informar ao publicar. */
  async importZephyrIssueCases(caseKeys: readonly string[], base: { tester?: string; environment?: string } = {}): Promise<Omit<ZephyrCycleImportResult, 'cycleKey'>> {
    const unique = [...new Set(caseKeys.map((k) => k.trim().toUpperCase()).filter(Boolean))];
    return this.importZephyrCases(unique.slice(0, CYCLE_CASES_MAX), base);
  }
  /**
   * Cria uma evidência de QA por chave de caso, com nome, objetivo, pré-condição e passos do Zephyr. Casos em série: o
   * Jira da TOTVS limita requisições em rajada. Um caso com erro não interrompe os outros (vai em `failed`).
   */
  async importZephyrCases(caseKeys: readonly string[], base: { tester?: string; environment?: string }, cycleKey?: string): Promise<Omit<ZephyrCycleImportResult, 'cycleKey'>> {
    const result: Omit<ZephyrCycleImportResult, 'cycleKey'> = { created: [], failed: [] };
    for (const caseKey of caseKeys) {
      try {
        const zcase = await this.zephyr.fetchZephyrCaseSteps(caseKey);
        const session = this.sessions.createSession({
          task: zcase.key,
          title: zcase.name,
          kind: 'qa',
          tester: base.tester,
          environment: base.environment,
          objective: zcase.objective,
          precondition: zcase.precondition,
          cycleKey
        });
        const withSteps = this.steps.addCaseSteps(session.id, zcase.steps);
        result.created.push({ caseKey: zcase.key, sessionId: withSteps.id, steps: withSteps.steps.length });
      } catch (err) {
        result.failed.push({ caseKey, error: err instanceof Error ? err.message : String(err) });
      }
    }
    return result;
  }
  async publishZephyrExecution(id: string, input: { cycleKey: string; caseKey: string; confirmed: boolean; attachPrints?: boolean }): Promise<ZephyrPublishResult> {
    return this.zephyr.publishZephyrExecution(id, input);
  }
  resendZephyrPrints(id: string, confirmed: boolean): Promise<ZephyrPublishResult> { return this.zephyr.resendPrints(id, confirmed); }
  attachZephyrPrints(id: string, input: Parameters<EvidenceZephyrService['attachZephyrPrints']>[1]) { return this.zephyr.attachZephyrPrints(id, input); }
  addCaseSteps(id: string, steps: readonly EvidenceCaseStep[]): EvidenceSession { return this.steps.addCaseSteps(id, steps); }
  setActions(id: string, stepId: string, actions: unknown): EvidenceSession { return this.steps.setActions(id, stepId, actions); }
  createReplaySession(id: string): EvidenceSession { return this.sessions.createReplaySession(id); }
  updateSession(id: string, patch: Partial<EvidenceSessionInput>): EvidenceSession { return this.sessions.updateSession(id, patch); }
  updateStep(id: string, stepId: string, patch: Partial<Pick<EvidenceStep, 'title' | 'testData' | 'expected' | 'actual' | 'result'>>): EvidenceSession {
    return this.steps.updateStep(id, stepId, patch);
  }
  deleteStep(id: string, stepId: string): EvidenceSession { return this.steps.deleteStep(id, stepId); }
  removeVideo(id: string, stepId: string): EvidenceSession { return this.media.removeVideo(id, stepId); }
  moveStep(id: string, stepId: string, direction: EvidenceMoveDirection): EvidenceSession { return this.steps.moveStep(id, stepId, direction); }
  duplicateStep(id: string, stepId: string): EvidenceSession { return this.steps.duplicateStep(id, stepId); }
  removeScreenshot(id: string, stepId: string): EvidenceSession { return this.steps.removeScreenshot(id, stepId); }
  setStepImage(id: string, stepId: string, png: Buffer): EvidenceSession { return this.steps.setStepImage(id, stepId, png); }
  addBlock(id: string, stepId: string, input: EvidenceBlockInput): EvidenceSession { return this.blocks.addBlock(id, stepId, input); }
  updateBlock(id: string, stepId: string, blockId: string, patch: Partial<EvidenceBlockInput>): EvidenceSession {
    return this.blocks.updateBlock(id, stepId, blockId, patch);
  }
  deleteBlock(id: string, stepId: string, blockId: string): EvidenceSession { return this.blocks.deleteBlock(id, stepId, blockId); }
  saveVideo(id: string, data: Buffer): EvidenceSession { return this.media.saveVideo(id, data); }
  deleteSession(id: string): void { this.sessions.deleteSession(id); }
  getImageDataUrl(id: string, name: string): string | null { return this.media.getImageDataUrl(id, name); }
  getVideoDataUrl(id: string, name: string): string | null { return this.media.getVideoDataUrl(id, name); }
  replaceImage(id: string, name: string, png: Buffer): boolean { return this.media.replaceImage(id, name, png); }
  async generateReport(id: string, withPdf: boolean, layout: EvidenceReportLayout = 'document', options?: EvidenceReportOptions): Promise<EvidenceReportFiles> {
    return this.reports.generateReport(id, withPdf, layout, options);
  }
  reportBaseName(id: string, layout: EvidenceReportLayout = 'document'): string { return this.reports.reportBaseName(id, layout); }
  previewJiraPublication(id: string, includeVideos: boolean, attachFiles = true): EvidenceJiraPreview {
    return this.jira.previewJiraPublication(id, includeVideos, attachFiles);
  }
  async publishToJira(id: string, rawKey: string, opts: { includeVideos: boolean; attachFiles?: boolean }): Promise<EvidenceJiraResult> {
    return this.jira.publishToJira(id, rawKey, opts);
  }
  /** Anexos e comentário numa issue, para o envio único do fluxo "Testar pela issue". */
  attachAndCommentOnIssue(rawKey: string, opts: Parameters<EvidenceJiraService['attachAndComment']>[1]): Promise<JiraIssueUpload> {
    return this.jira.attachAndComment(rawKey, opts);
  }
  async lookupIssue(rawKey: string): Promise<EvidenceJiraIssue> { return this.jira.lookupIssue(rawKey); }
  getIssueDetails(rawKey: string) { return this.jira.getIssueDetails(rawKey); }
}
