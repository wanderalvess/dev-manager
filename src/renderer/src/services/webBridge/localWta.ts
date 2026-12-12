import type { ElectronAPI } from '../../../../preload/index';

const DESKTOP_ONLY = 'A instalação do WTA só está disponível no aplicativo desktop (roda o instalador neste Windows).';

/** Adaptador web da instalação do WTA: o servidor Express não expõe essa operação. */
export function createLocalWtaApi() {
  return {
    inspectLocalWta: async () => ({ success: false, error: DESKTOP_ONLY }),
    checkLocalWtaPorts: async () => ({ success: false, busy: [], error: DESKTOP_ONLY }),
    openLocalWtaInstaller: async () => ({ success: false, error: DESKTOP_ONLY }),
    installLocalWta: async () => ({ success: false, error: DESKTOP_ONLY }),
    onLocalWtaProgress: () => () => {}
  } satisfies Partial<ElectronAPI>;
}
