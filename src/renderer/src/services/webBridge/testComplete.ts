import type { ElectronAPI } from '../../../../preload/index';

const desktopOnly = () => Promise.reject(new Error('O comparador de logs do TestComplete está disponível apenas no app desktop.'));

/** Os logs ficam na máquina de quem usa, que o servidor não enxerga: no modo web os canais só recusam com uma mensagem clara. */
export function createTestCompleteApi() {
  return {
    testCompleteChooseFiles: desktopOnly,
    testCompleteChooseFolder: desktopOnly,
    testCompleteDroppedPath: () => '',
    testCompleteExpandPaths: desktopOnly,
    testCompleteInspect: desktopOnly,
    testCompleteAnalyze: desktopOnly,
    testCompleteKeepResult: desktopOnly,
    testCompleteListRecents: desktopOnly,
    testCompleteOpenRecent: desktopOnly,
    testCompleteClearRecents: desktopOnly,
    testCompleteOpenLog: desktopOnly,
    testCompleteChooseProjectFolder: desktopOnly,
    testCompleteListScenarios: desktopOnly,
    testCompleteReadScenario: desktopOnly,
    testCompleteReadLibrary: desktopOnly,
    testCompleteReadRoute: desktopOnly,
    testCompleteChooseExportFolder: desktopOnly,
    testCompleteExport: desktopOnly,
    testCompleteExportSteps: desktopOnly,
    testCompleteRunCheck: desktopOnly,
    testCompleteOpenExport: desktopOnly,
    testCompleteShowExport: desktopOnly,
    onTestCompleteProgress: () => () => {}
  } satisfies Partial<ElectronAPI>;
}
