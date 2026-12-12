import type { AppSettings } from '../../../shared/types';

export interface EvidenceServiceDeps {
  rootDir: string;
  getSettings: () => AppSettings;
  fetchImpl: typeof fetch;
  /** Converte o HTML em PDF (BrowserWindow oculta no app real). */
  renderPdf: (htmlPath: string) => Promise<Buffer>;
  now?: () => Date;
}
