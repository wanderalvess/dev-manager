import type { ElectronAPI } from '../../../../preload/index';

const DESKTOP_ONLY = 'A instalação do WinThor só está disponível no aplicativo desktop (copia arquivos neste Windows).';

/** Adaptador web da instalação do WinThor desktop: o servidor Express não expõe essa operação. */
export function createLocalDesktopApi() {
  const unavailable = async () => ({ success: false, error: DESKTOP_ONLY });
  return {
    inspectLocalDesktop: unavailable,
    pickLocalDesktopSource: unavailable,
    pickLocalDesktopIni: unavailable,
    planLocalDesktop: async () => ({ success: false, error: DESKTOP_ONLY, add: 0, replace: [], same: 0, bytes: 0 }),
    installLocalDesktop: unavailable,
    cancelLocalDesktop: async () => undefined,
    openLocalDesktopMenu: unavailable,
    onLocalDesktopProgress: () => () => {}
  } satisfies Partial<ElectronAPI>;
}
