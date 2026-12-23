import { ipcRenderer, webUtils } from 'electron';
import type { TestCompleteExportRequest, TestCompleteExportResult, TestCompleteStepExportRequest } from '../shared/testCompleteExport';
import type { TestCompleteCheckRequest, TestCompleteCheckResult } from '../shared/testCompleteCheck';
import type { TestCompleteLibraryEntry, TestCompleteProjectListing, TestCompleteRouteItem, TestCompleteScenarioDetail, TestCompleteScenarioRef } from '../shared/testCompleteProjectTypes';
import type {
  TestCompleteLogCheck,
  TestCompleteReadProgress,
  TestCompleteRecent,
  TestCompleteResult
} from '../shared/testCompleteTypes';

/** Canais testcomplete:* do preload (comparador de logs), isolados para não crescer o index.ts. */
export const testCompleteApi = {
  testCompleteChooseFiles: (): Promise<string[]> => ipcRenderer.invoke('testcomplete:choose-files'),
  testCompleteChooseFolder: (): Promise<string[] | null> => ipcRenderer.invoke('testcomplete:choose-folder'),
  /** Caminho de um arquivo ou pasta arrastado para a tela: o navegador só entrega o nome. */
  testCompleteDroppedPath: (file: File): string => webUtils.getPathForFile(file),
  testCompleteExpandPaths: (paths: string[]): Promise<string[]> => ipcRenderer.invoke('testcomplete:expand-paths', paths),
  testCompleteInspect: (filePath: string): Promise<TestCompleteLogCheck> => ipcRenderer.invoke('testcomplete:inspect', filePath),
  testCompleteAnalyze: (filePaths: string[]): Promise<TestCompleteResult> => ipcRenderer.invoke('testcomplete:analyze', filePaths),
  /** Guarda o resultado em Comparações recentes. */
  testCompleteKeepResult: (result: TestCompleteResult): Promise<void> => ipcRenderer.invoke('testcomplete:keep-result', result),
  testCompleteListRecents: (): Promise<TestCompleteRecent[]> => ipcRenderer.invoke('testcomplete:list-recents'),
  /** null quando o resultado não está mais guardado. */
  testCompleteOpenRecent: (id: string): Promise<TestCompleteResult | null> => ipcRenderer.invoke('testcomplete:open-recent', id),
  testCompleteClearRecents: (): Promise<void> => ipcRenderer.invoke('testcomplete:clear-recents'),
  /** Abre no navegador o log original, com as telas e as mensagens do TestComplete. */
  testCompleteOpenLog: (filePath: string): Promise<void> => ipcRenderer.invoke('testcomplete:open-log', filePath),
  testCompleteChooseProjectFolder: (): Promise<string | null> => ipcRenderer.invoke('testcomplete:choose-project-folder'),
  /** Lê as pastas salvas nas configurações e os cenários de cada uma. */
  testCompleteListScenarios: (): Promise<TestCompleteProjectListing[]> => ipcRenderer.invoke('testcomplete:list-scenarios'),
  testCompleteReadScenario: (projectId: string, scenarioId: string): Promise<TestCompleteScenarioDetail> =>
    ipcRenderer.invoke('testcomplete:read-scenario', projectId, scenarioId),
  /** Resumo de cada cenário de uma pasta, relido só quando os arquivos dela mudam. */
  testCompleteReadLibrary: (projectId: string): Promise<Record<string, TestCompleteLibraryEntry>> =>
    ipcRenderer.invoke('testcomplete:read-library', projectId),
  testCompleteReadRoute: (refs: TestCompleteScenarioRef[]): Promise<TestCompleteRouteItem[]> => ipcRenderer.invoke('testcomplete:read-route', refs),
  testCompleteChooseExportFolder: (): Promise<string | null> => ipcRenderer.invoke('testcomplete:choose-export-folder'),
  testCompleteExport: (request: TestCompleteExportRequest): Promise<TestCompleteExportResult> => ipcRenderer.invoke('testcomplete:export', request),
  testCompleteExportSteps: (request: TestCompleteStepExportRequest): Promise<TestCompleteExportResult> =>
    ipcRenderer.invoke('testcomplete:export-steps', request),
  testCompleteRunCheck: (request: TestCompleteCheckRequest): Promise<TestCompleteCheckResult> =>
    ipcRenderer.invoke('testcomplete:run-check', request),
  /** Abre um arquivo exportado nesta sessão; qualquer outro caminho é recusado. */
  testCompleteOpenExport: (filePath: string): Promise<boolean> => ipcRenderer.invoke('testcomplete:open-export', filePath),
  testCompleteShowExport: (filePath: string): Promise<boolean> => ipcRenderer.invoke('testcomplete:show-export', filePath),
  onTestCompleteProgress: (callback: (progress: TestCompleteReadProgress) => void): (() => void) => {
    const subscription = (_: unknown, progress: TestCompleteReadProgress) => callback(progress);
    ipcRenderer.on('testcomplete:progress', subscription);
    return () => {
      ipcRenderer.removeListener('testcomplete:progress', subscription);
    };
  }
};
