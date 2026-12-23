import { app, dialog, ipcMain, shell } from 'electron';
import path from 'path';
import type { TestCompleteCheckRequest } from '../../../shared/testCompleteCheck';
import type { TestCompleteExportRequest, TestCompleteStepExportRequest } from '../../../shared/testCompleteExport';
import type { TestCompleteScenarioRef } from '../../../shared/testCompleteProjectTypes';
import type { TestCompleteResult } from '../../../shared/testCompleteTypes';
import { getAppDataDir } from '../../services/ConfigService';
import { TestCompleteCheckService } from '../../services/testcomplete/TestCompleteCheckService';
import { TestCompleteExportService } from '../../services/testcomplete/TestCompleteExportService';
import { TestCompleteLibraryService } from '../../services/testcomplete/TestCompleteLibraryService';
import { describeProblem, findLogProblem, TestCompleteLogService } from '../../services/testcomplete/TestCompleteLogService';
import { TestCompleteLogViewer } from '../../services/testcomplete/TestCompleteLogViewer';
import { TestCompleteRecentStore } from '../../services/testcomplete/TestCompleteRecentStore';
import { TestCompleteScenarioService } from '../../services/testcomplete/TestCompleteScenarioService';
import { readTestCompleteSettings } from '../../../shared/testCompleteSettings';
import { safeSend } from '../../utils/ipcSend';
import type { IpcContext } from '../ipcContext';

const asPaths = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && item !== '') : [];

const asCheck = (value: unknown): TestCompleteCheckRequest => {
  const request = (value ?? {}) as Record<string, unknown>;
  const values = Object.entries((request.values ?? {}) as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === 'string');
  return {
    projectId: String(request.projectId ?? ''),
    scenarioId: String(request.scenarioId ?? ''),
    step: Number(request.step),
    query: Number(request.query),
    values: Object.fromEntries(values)
  };
};

const asRefs = (value: unknown): TestCompleteScenarioRef[] =>
  (Array.isArray(value) ? value : []).map((ref) => ({ projectId: String(ref?.projectId ?? ''), scenarioId: String(ref?.scenarioId ?? '') }));

/** Logs e passo a passo do TestComplete. Canais: testcomplete:* */
export function registerTestCompleteHandlers({ mainWindow, configService, databaseService }: IpcContext): void {
  const service = new TestCompleteLogService();
  const exporter = new TestCompleteExportService();
  const recents = new TestCompleteRecentStore(path.join(getAppDataDir(), 'testcomplete-results'));
  const viewer = new TestCompleteLogViewer();
  const scenarios = new TestCompleteScenarioService();
  const checks = new TestCompleteCheckService(scenarios, (config, sql, maxRows) => databaseService.executeQuery(config, sql, maxRows));
  const library = new TestCompleteLibraryService(path.join(getAppDataDir(), 'testcomplete-library.json'), app.getVersion());
  // As pastas vêm sempre das configurações salvas, nunca do argumento do canal: a tela só escolhe entre elas.
  const testCompleteSettings = () => readTestCompleteSettings(configService.getSettings().testComplete);
  app.on('before-quit', () => void viewer.close());

  ipcMain.handle('testcomplete:choose-files', async () => {
    const picked = await dialog.showOpenDialog(mainWindow, {
      title: 'Escolher logs do TestComplete',
      filters: [{ name: 'Log do TestComplete (*.mht)', extensions: ['mht', 'mhtml'] }],
      properties: ['openFile', 'multiSelections']
    });
    return picked.canceled ? [] : picked.filePaths;
  });
  // null = a pessoa desistiu; lista vazia = a pasta não tem nenhum .mht, e a tela avisa.
  ipcMain.handle('testcomplete:choose-folder', async () => {
    const picked = await dialog.showOpenDialog(mainWindow, { title: 'Escolher a pasta dos logs', properties: ['openDirectory'] });
    return picked.canceled ? null : service.expandPaths(picked.filePaths);
  });
  ipcMain.handle('testcomplete:expand-paths', (_, paths: unknown) => service.expandPaths(asPaths(paths)));
  ipcMain.handle('testcomplete:inspect', (_, filePath: unknown) =>
    service.inspect(String(filePath ?? ''), (progress) => safeSend(mainWindow, 'testcomplete:progress', progress))
  );
  ipcMain.handle('testcomplete:analyze', (_, filePaths: unknown) => service.analyze(asPaths(filePaths)));
  // Separado da análise: com o disco ocupado, gravar leva segundos, e o resultado já pode estar na tela.
  ipcMain.handle('testcomplete:keep-result', (_, result: TestCompleteResult) => recents.save(result));
  ipcMain.handle('testcomplete:list-recents', () => recents.list());
  ipcMain.handle('testcomplete:open-recent', async (_, id: unknown): Promise<TestCompleteResult | null> => {
    const result = await recents.get(String(id ?? ''));
    if (!result) return null;
    const logs = result.logs.map(async (log) => ({ ...log, problem: await findLogProblem(log.filePath, log.sizeBytes) }));
    return { runs: result.runs, logs: await Promise.all(logs) };
  });
  ipcMain.handle('testcomplete:clear-recents', () => recents.clear());
  ipcMain.handle('testcomplete:open-log', async (_, filePath: unknown) => {
    const address = await viewer.open(String(filePath ?? '')).catch((err) => {
      throw new Error(describeProblem(err));
    });
    await shell.openExternal(address);
  });
  ipcMain.handle('testcomplete:choose-project-folder', async () => {
    const picked = await dialog.showOpenDialog(mainWindow, { title: 'Escolher a pasta do projeto do TestComplete', properties: ['openDirectory'] });
    return picked.canceled ? null : (picked.filePaths[0] ?? null);
  });
  ipcMain.handle('testcomplete:list-scenarios', () => scenarios.list(testCompleteSettings()));
  ipcMain.handle('testcomplete:read-scenario', (_, projectId: unknown, scenarioId: unknown) =>
    scenarios.read(testCompleteSettings(), String(projectId ?? ''), String(scenarioId ?? ''))
  );
  ipcMain.handle('testcomplete:read-library', (_, projectId: unknown) => library.read(testCompleteSettings(), String(projectId ?? '')));
  ipcMain.handle('testcomplete:read-route', (_, refs: unknown) => scenarios.readRoute(testCompleteSettings(), asRefs(refs)));
  ipcMain.handle('testcomplete:run-check', (_, request: unknown) =>
    checks.run(testCompleteSettings(), configService.getSettings().databaseConnections ?? [], asCheck(request))
  );
  ipcMain.handle('testcomplete:choose-export-folder', async () => {
    const picked = await dialog.showOpenDialog(mainWindow, { title: 'Escolher onde salvar', properties: ['openDirectory', 'createDirectory'] });
    return picked.canceled ? null : (picked.filePaths[0] ?? null);
  });
  ipcMain.handle('testcomplete:export', (_, request: TestCompleteExportRequest) => exporter.export(request));
  ipcMain.handle('testcomplete:export-steps', (_, request: TestCompleteStepExportRequest) => exporter.exportSteps(request));
  ipcMain.handle('testcomplete:open-export', async (_, filePath: unknown) => {
    if (typeof filePath !== 'string' || !exporter.wasSaved(filePath)) return false;
    return (await shell.openPath(filePath)) === '';
  });
  ipcMain.handle('testcomplete:show-export', (_, filePath: unknown) => {
    if (typeof filePath !== 'string' || !exporter.wasSaved(filePath)) return false;
    shell.showItemInFolder(filePath);
    return true;
  });
}
