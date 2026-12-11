import type { EvidenceCaseStep, ZephyrCaseImport } from '../../shared/evidenceCaseSteps';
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
import { EvidenceJiraService } from './evidence/jiraService';
import { EvidenceMediaService } from './evidence/mediaService';
import { EvidenceReportService } from './evidence/reportService';
import { EvidenceSessionStore } from './evidence/sessionStore';
import { EvidenceStepService } from './evidence/stepService';
import { EvidenceZephyrService } from './evidence/zephyrService';

export type { EvidenceServiceDeps } from './evidence/dependencies';

export class EvidenceService {
  private readonly sessions: EvidenceSessionStore;
  private readonly steps: EvidenceStepService;
  private readonly blocks: EvidenceBlockService;
  private readonly media: EvidenceMediaService;
  private readonly reports: EvidenceReportService;
  private readonly zephyr: EvidenceZephyrService;
  private readonly jira: EvidenceJiraService;

  constructor(private readonly deps: EvidenceServiceDeps) {
    this.sessions = new EvidenceSessionStore(this.deps);
    this.media = new EvidenceMediaService(this.sessions, this.deps);
    this.steps = new EvidenceStepService(this.sessions, this.media, this.deps);
    this.blocks = new EvidenceBlockService(this.sessions, this.deps);
    this.reports = new EvidenceReportService(this.sessions, this.deps);
    this.zephyr = new EvidenceZephyrService(this.sessions, this.deps);
    this.jira = new EvidenceJiraService(this.sessions, this.reports, this.deps);
  }

  getRootDir(): string { return this.sessions.getRootDir(); }
  getSessionDir(id: string): string { return this.sessions.getSessionDir(id); }
  createSession(input: EvidenceSessionInput): EvidenceSession { return this.sessions.createSession(input); }
  get(id: string): EvidenceSession { return this.sessions.get(id); }
  list(): EvidenceSessionListItem[] { return this.sessions.list(); }
  addStep(id: string, png: Buffer | null, title?: string, extra?: { actions?: EvidenceAction[]; marker?: EvidenceMarker; expected?: string }): EvidenceSession {
    return this.steps.addStep(id, png, title, extra);
  }
  async fetchZephyrCaseSteps(caseKey: string): Promise<ZephyrCaseImport> {
    return this.zephyr.fetchZephyrCaseSteps(caseKey);
  }
  async publishZephyrExecution(id: string, input: { cycleKey: string; caseKey: string; confirmed: boolean }): Promise<{ status: string; cycleKey: string; caseKey: string }> {
    return this.zephyr.publishZephyrExecution(id, input);
  }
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
  async lookupIssue(rawKey: string): Promise<EvidenceJiraIssue> { return this.jira.lookupIssue(rawKey); }
  getIssueDetails(rawKey: string) { return this.jira.getIssueDetails(rawKey); }
}
