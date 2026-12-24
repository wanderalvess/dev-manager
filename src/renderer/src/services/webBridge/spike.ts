import type { ElectronAPI } from '../../../../preload/index';

const desktopOnly = () => Promise.reject(new Error('O documento de Spike está disponível apenas no app desktop.'));

/** O Spike fica na pasta de evidências, no disco local: no modo web os canais só recusam com uma mensagem clara. */
export function createSpikeApi() {
  return {
    spikeList: () => Promise.resolve([]),
    spikeGet: desktopOnly,
    spikeCreate: desktopOnly,
    spikeUpdate: desktopOnly,
    spikeDelete: desktopOnly,
    spikeReport: desktopOnly,
    spikePreviewJira: desktopOnly,
    spikePublishJira: desktopOnly,
    spikeOpenFile: () => Promise.resolve(false)
  } satisfies Partial<ElectronAPI>;
}
