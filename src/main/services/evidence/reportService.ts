import fs from 'fs';
import path from 'path';
import type { EvidenceReportOptions } from '../../../shared/evidenceReportOptions';
import { evidenceReportBase, isValidEvidenceFileName, type EvidenceReportFiles, type EvidenceReportLayout, type EvidenceSession } from '../../../shared/evidenceTypes';
import { buildEvidenceHtml } from './evidenceReport';
import type { EvidenceServiceDeps } from './dependencies';
import type { EvidenceSessionStore } from './sessionStore';

export class EvidenceReportService {
  constructor(private readonly sessions: EvidenceSessionStore, private readonly deps: EvidenceServiceDeps) {}

  private screenshotNames(session: EvidenceSession): string[] {
    const names = new Set<string>();
    for (const step of session.steps) {
      if (step.screenshot && isValidEvidenceFileName(step.screenshot) && fs.existsSync(path.join(this.sessions.getSessionDir(session.id), step.screenshot))) names.add(step.screenshot);
    }
    return [...names];
  }

  private async embedImages(session: EvidenceSession): Promise<Map<string, string>> {
    const dir = this.sessions.getSessionDir(session.id);
    const entries = await Promise.all(
      this.screenshotNames(session).map(async (name): Promise<[string, string]> => [name, `data:image/png;base64,${(await fs.promises.readFile(path.join(dir, name))).toString('base64')}`])
    );
    return new Map(entries);
  }

  private linkImages(session: EvidenceSession): Map<string, string> {
    return new Map(this.screenshotNames(session).map((name) => [name, name]));
  }

  async generateReport(
    id: string,
    withPdf: boolean,
    layout: EvidenceReportLayout = 'document',
    options?: EvidenceReportOptions
  ): Promise<EvidenceReportFiles> {
    const session = this.sessions.get(id);
    const dir = this.sessions.getSessionDir(id);
    const base = evidenceReportBase(layout, session.task);
    const html = path.join(dir, `${base}.html`);
    const kind = layout === 'slides' ? 'slides' : 'document';
    // O PDF sai de uma cópia com os prints por referência: o Chromium carrega os arquivos direto em vez de decodificar um HTML de centenas de MB.
    const [embedded, pdfSource] = await Promise.all([
      this.embedImages(session).then((images) => buildEvidenceHtml(session, images, kind, options)),
      Promise.resolve(withPdf ? buildEvidenceHtml(session, this.linkImages(session), kind, options) : '')
    ]);
    await fs.promises.writeFile(html, embedded, 'utf-8');
    if (!withPdf) return { html };
    const pdf = path.join(dir, `${base}.pdf`);
    const temp = path.join(dir, `${base}.pdf-origem.html`);
    try {
      await fs.promises.writeFile(temp, pdfSource, 'utf-8');
      await fs.promises.writeFile(pdf, await this.deps.renderPdf(temp));
    } finally {
      await fs.promises.rm(temp, { force: true });
    }
    return { html, pdf };
  }

  reportBaseName(id: string, layout: EvidenceReportLayout = 'document'): string {
    return evidenceReportBase(layout, this.sessions.get(id).task);
  }
}
