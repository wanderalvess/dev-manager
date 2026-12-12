import type { ElectronAPI } from '../../../../preload/index';

const DESKTOP_ONLY = 'Os complementos do ambiente local só estão disponíveis no aplicativo desktop.';

/** Adaptador web dos complementos do ambiente local: o servidor Express não expõe essa operação. */
export function createLocalExtrasApi() {
  return {
    getLocalExtrasStatus: async () => ({ success: false, error: DESKTOP_ONLY }),
    installLocalExtra: async () => ({ success: false, error: DESKTOP_ONLY }),
    onLocalExtraProgress: () => () => {}
  } satisfies Partial<ElectronAPI>;
}
