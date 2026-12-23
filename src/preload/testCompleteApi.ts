import { ipcRenderer, webUtils } from 'electron';
import type { TestCompleteExportRequest, TestCompleteExportResult } from '../shared/testCompleteExport';
import type { TestCompleteLogCheck, TestCompleteReadProgress, TestCompleteRun } from '../shared/testCompleteTypes';

/** Canais testcomplete:* do preload (comparador de logs), isolados para não crescer o index.ts. */
export const testCompleteApi = {
  testCompleteChooseFiles: (): Promise<string[]> => ipcRenderer.invoke('testcomplete:choose-files'),
  testCompleteChooseFolder: (): Promise<string[] | null> => ipcRenderer.invoke('testcomplete:choose-folder'),
  /** Caminho de um arquivo ou pasta arrastado para a tela: o navegador só entrega o nome. */
  testCompleteDroppedPath: (file: File): string => webUtils.getPathForFile(file),
  testCompleteExpandPaths: (paths: string[]): Promise<string[]> => ipcRenderer.invoke('testcomplete:expand-paths', paths),
  testCompleteInspect: (filePath: string): Promise<TestCompleteLogCheck> => ipcRenderer.invoke('testcomplete:inspect', filePath),
  testCompleteAnalyze: (filePaths: string[]): Promise<TestCompleteRun[]> => ipcRenderer.invoke('testcomplete:analyze', filePaths),
  testCompleteChooseExportFolder: (): Promise<string | null> => ipcRenderer.invoke('testcomplete:choose-export-folder'),
  testCompleteExport: (request: TestCompleteExportRequest): Promise<TestCompleteExportResult> => ipcRenderer.invoke('testcomplete:export', request),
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
