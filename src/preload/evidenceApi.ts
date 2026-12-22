import type { EvidenceBugContext, EvidenceBugInput, EvidenceBugResult } from '../shared/evidenceBug';
import { ipcRenderer } from 'electron';
import type { EvidenceReportOptions } from '../shared/evidenceReportOptions';
import type { EvidenceReplayOptions } from '../shared/evidenceReplayOptions';
import {
  EVIDENCE_AUTO_ERROR_EVENT,
  EVIDENCE_AUTO_EVENT,
  EVIDENCE_HOTKEY_EVENT,
  EVIDENCE_HOTKEY_STEP_EVENT,
  EVIDENCE_REPLAY_EVENT,
  type EvidenceAction,
  type EvidenceReplayProgress,
  type EvidenceReplayResult,
  type EvidenceBlockInput,
  type EvidenceCaptureSource,
  type EvidenceHotkeyResult,
  type EvidenceHotkeyStepResult,
  type EvidenceJiraIssue,
  type EvidenceJiraPreview,
  type EvidenceJiraResult,
  type EvidenceMoveDirection,
  type EvidenceReportFiles,
  type EvidenceReportLayout,
  type EvidenceSession,
  type EvidenceSessionInput,
  type EvidenceSessionListItem,
  type EvidenceStep
} from '../shared/evidenceTypes';
import type { EvidenceCaseStep, ZephyrCaseImport, ZephyrCycleImport, ZephyrCycleImportResult } from '../shared/evidenceCaseSteps';
import type { ZephyrPublishResult } from '../shared/evidenceZephyrAttachments';
import type { ZephyrIssueCases } from '../shared/zephyrIssueCases';

export type EvidenceStepPatch = Partial<Pick<EvidenceStep, 'title' | 'testData' | 'expected' | 'actual' | 'result'>>;

/** Canais evidence:* do preload (módulo Evidências), isolados para não crescer o index.ts. */
export const evidenceApi = {
  evidenceRootDir: (): Promise<string> => ipcRenderer.invoke('evidence:root-dir'),
  evidenceList: (): Promise<EvidenceSessionListItem[]> => ipcRenderer.invoke('evidence:list'),
  evidenceCreate: (input: EvidenceSessionInput): Promise<EvidenceSession> => ipcRenderer.invoke('evidence:create', input),
  evidenceGet: (id: string): Promise<EvidenceSession> => ipcRenderer.invoke('evidence:get', id),
  evidenceDelete: (id: string): Promise<boolean> => ipcRenderer.invoke('evidence:delete', id),
  /** `sourceId`: a origem escolhida na tela, usada pelo atalho global. */
  evidenceSetActive: (id: string | null, sourceId?: string): Promise<boolean> => ipcRenderer.invoke('evidence:set-active', id, sourceId),
  /** Fixa o passo que recebe o print do atalho global (ou solta, com `null`). Tem precedência sobre `evidenceSetActive`. */
  evidenceSetHotkeyStep: (id: string | null, stepId: string | null): Promise<boolean> => ipcRenderer.invoke('evidence:set-hotkey-step', id, stepId),
  evidenceListSources: (): Promise<EvidenceCaptureSource[]> => ipcRenderer.invoke('evidence:list-sources'),
  /** Com `stepId`, o print entra nesse passo; sem ele, cria um passo novo. */
  evidenceCapture: (id: string, sourceId?: string, title?: string, stepId?: string): Promise<EvidenceSession> =>
    ipcRenderer.invoke('evidence:capture', id, sourceId, title, stepId),
  evidenceAddImage: (id: string, dataUrl: string, title?: string): Promise<EvidenceSession> =>
    ipcRenderer.invoke('evidence:add-image', id, dataUrl, title),
  evidenceSetStepImage: (id: string, stepId: string, dataUrl: string): Promise<EvidenceSession> =>
    ipcRenderer.invoke('evidence:set-step-image', id, stepId, dataUrl),
  evidenceAddNote: (id: string, title?: string): Promise<EvidenceSession> => ipcRenderer.invoke('evidence:add-note', id, title),
  evidenceUpdateSession: (id: string, patch: Partial<EvidenceSessionInput>): Promise<EvidenceSession> => ipcRenderer.invoke('evidence:update-session', id, patch),
  evidenceUpdateStep: (id: string, stepId: string, patch: EvidenceStepPatch): Promise<EvidenceSession> =>
    ipcRenderer.invoke('evidence:update-step', id, stepId, patch),
  evidenceDeleteStep: (id: string, stepId: string): Promise<EvidenceSession> => ipcRenderer.invoke('evidence:delete-step', id, stepId),
  evidenceAddCaseSteps: (id: string, steps: EvidenceCaseStep[]): Promise<EvidenceSession> => ipcRenderer.invoke('evidence:add-case-steps', id, steps),
  evidenceResendZephyrPrints: (id: string, confirmed: boolean): Promise<ZephyrPublishResult> => ipcRenderer.invoke('evidence:resend-zephyr-prints', id, confirmed),
  evidencePublishZephyr: (id: string, input: { cycleKey: string; caseKey: string; confirmed: boolean; attachPrints?: boolean }): Promise<ZephyrPublishResult> => ipcRenderer.invoke('evidence:publish-zephyr', id, input),
  evidenceFetchZephyrCycle: (key: string): Promise<ZephyrCycleImport> => ipcRenderer.invoke('evidence:fetch-zephyr-cycle', key),
  evidenceFetchZephyrIssueCases: (issueKey: string): Promise<ZephyrIssueCases> => ipcRenderer.invoke('evidence:fetch-zephyr-issue-cases', issueKey),
  evidenceImportZephyrIssueCases: (caseKeys: string[], base: { tester?: string; environment?: string }): Promise<Omit<ZephyrCycleImportResult, 'cycleKey'>> =>
    ipcRenderer.invoke('evidence:import-zephyr-issue-cases', caseKeys, base),
  evidenceImportZephyrCycle: (key: string, caseKeys: string[], base: { tester?: string; environment?: string }): Promise<ZephyrCycleImportResult> =>
    ipcRenderer.invoke('evidence:import-zephyr-cycle', key, caseKeys, base),
  evidenceFetchZephyrCase: (key: string): Promise<ZephyrCaseImport> => ipcRenderer.invoke('evidence:fetch-zephyr-case', key),
  evidenceMoveStep: (id: string, stepId: string, direction: EvidenceMoveDirection): Promise<EvidenceSession> => ipcRenderer.invoke('evidence:move-step', id, stepId, direction),
  evidenceDuplicateStep: (id: string, stepId: string): Promise<EvidenceSession> => ipcRenderer.invoke('evidence:duplicate-step', id, stepId),
  evidenceRemoveScreenshot: (id: string, stepId: string): Promise<EvidenceSession> => ipcRenderer.invoke('evidence:remove-screenshot', id, stepId),
  evidenceRemoveVideo: (id: string, stepId: string): Promise<EvidenceSession> => ipcRenderer.invoke('evidence:remove-video', id, stepId),
  evidenceSaveVideo: (id: string, data: ArrayBuffer): Promise<EvidenceSession> => ipcRenderer.invoke('evidence:save-video', id, data),
  evidenceAddBlock: (id: string, stepId: string, input: EvidenceBlockInput): Promise<EvidenceSession> =>
    ipcRenderer.invoke('evidence:add-block', id, stepId, input),
  evidenceUpdateBlock: (id: string, stepId: string, blockId: string, patch: Partial<EvidenceBlockInput>): Promise<EvidenceSession> =>
    ipcRenderer.invoke('evidence:update-block', id, stepId, blockId, patch),
  evidenceDeleteBlock: (id: string, stepId: string, blockId: string): Promise<EvidenceSession> =>
    ipcRenderer.invoke('evidence:delete-block', id, stepId, blockId),
  evidenceReport: (id: string, withPdf: boolean, layout?: EvidenceReportLayout, options?: EvidenceReportOptions): Promise<EvidenceReportFiles> =>
    ipcRenderer.invoke('evidence:report', id, withPdf, layout, options),
  evidenceGetImage: (id: string, name: string): Promise<string | null> => ipcRenderer.invoke('evidence:get-image', id, name),
  evidenceGetVideo: (id: string, name: string): Promise<string | null> => ipcRenderer.invoke('evidence:get-video', id, name),
  evidenceSaveImage: (id: string, name: string, dataUrl: string): Promise<boolean> => ipcRenderer.invoke('evidence:save-image', id, name, dataUrl),
  evidenceOpenFolder: (id?: string): Promise<boolean> => ipcRenderer.invoke('evidence:open-folder', id),
  evidenceOpenFile: (id: string, kind: 'html' | 'pdf', layout?: EvidenceReportLayout): Promise<boolean> =>
    ipcRenderer.invoke('evidence:open-file', id, kind, layout),
  evidenceSetRecordingSource: (sourceId: string | null): Promise<boolean> => ipcRenderer.invoke('evidence:set-recording-source', sourceId),
  evidenceDevEnvironment: (projectPath?: string): Promise<{ text: string }> => ipcRenderer.invoke('evidence:dev-environment', projectPath),
  evidenceAttachDevProof: (id: string, stepId: string, kind: 'karaf-log' | 'oracle-sql'): Promise<{ ok: true; session: EvidenceSession } | { ok: false; error: string }> =>
    ipcRenderer.invoke('evidence:attach-dev-proof', id, stepId, kind),
  evidenceBugContext: (parentKey: string, typeId?: string): Promise<EvidenceBugContext> => ipcRenderer.invoke('evidence:bug-context', parentKey, typeId),
  evidenceCreateBug: (id: string, input: EvidenceBugInput): Promise<EvidenceBugResult> => ipcRenderer.invoke('evidence:create-bug', id, input),
  evidenceLookupIssue: (issueKey: string): Promise<EvidenceJiraIssue> => ipcRenderer.invoke('evidence:lookup-issue', issueKey),
  evidencePreviewJira: (id: string, includeVideos: boolean, attachFiles?: boolean): Promise<EvidenceJiraPreview> =>
    ipcRenderer.invoke('evidence:preview-jira', id, includeVideos, attachFiles),
  evidencePublishJira: (id: string, issueKey: string, includeVideos: boolean, attachFiles?: boolean): Promise<EvidenceJiraResult> =>
    ipcRenderer.invoke('evidence:publish-jira', id, issueKey, includeVideos, attachFiles),
  evidenceRecordClicksStart: (id: string, options?: Partial<EvidenceReplayOptions>): Promise<boolean> => ipcRenderer.invoke('evidence:record-clicks-start', id, options),
  evidenceRecordClicksStop: (): Promise<boolean> => ipcRenderer.invoke('evidence:record-clicks-stop'),
  evidenceSetActions: (id: string, stepId: string, actions: EvidenceAction[]): Promise<EvidenceSession> =>
    ipcRenderer.invoke('evidence:set-actions', id, stepId, actions),
  evidenceReplay: (id: string, options?: Partial<EvidenceReplayOptions>): Promise<EvidenceReplayResult> => ipcRenderer.invoke('evidence:replay', id, options),
  onEvidenceAutoStep: (callback: (session: EvidenceSession | null) => void): (() => void) => {
    const listener = (_: unknown, session: EvidenceSession | null) => callback(session);
    ipcRenderer.on(EVIDENCE_AUTO_EVENT, listener);
    return () => ipcRenderer.removeListener(EVIDENCE_AUTO_EVENT, listener);
  },
  onEvidenceAutoError: (callback: (message: string) => void): (() => void) => {
    const listener = (_: unknown, message: string) => callback(message);
    ipcRenderer.on(EVIDENCE_AUTO_ERROR_EVENT, listener);
    return () => ipcRenderer.removeListener(EVIDENCE_AUTO_ERROR_EVENT, listener);
  },
  onEvidenceReplayProgress: (callback: (progress: EvidenceReplayProgress) => void): (() => void) => {
    const listener = (_: unknown, progress: EvidenceReplayProgress) => callback(progress);
    ipcRenderer.on(EVIDENCE_REPLAY_EVENT, listener);
    return () => ipcRenderer.removeListener(EVIDENCE_REPLAY_EVENT, listener);
  },
  onEvidenceHotkey: (callback: (result: EvidenceHotkeyResult) => void): (() => void) => {
    const listener = (_: unknown, result: EvidenceHotkeyResult) => callback(result);
    ipcRenderer.on(EVIDENCE_HOTKEY_EVENT, listener);
    return () => ipcRenderer.removeListener(EVIDENCE_HOTKEY_EVENT, listener);
  },
  onEvidenceHotkeyStep: (callback: (result: EvidenceHotkeyStepResult) => void): (() => void) => {
    const listener = (_: unknown, result: EvidenceHotkeyStepResult) => callback(result);
    ipcRenderer.on(EVIDENCE_HOTKEY_STEP_EVENT, listener);
    return () => ipcRenderer.removeListener(EVIDENCE_HOTKEY_STEP_EVENT, listener);
  }
};
