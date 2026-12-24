import fs from 'fs';
import path from 'path';
import { guessJiraKey, isValidEvidenceFileName, type EvidenceReportFiles, type EvidenceSession } from '../../../shared/evidenceTypes';
import { spikePublishProblems } from '../../../shared/spikeChecks';
import type { SpikeDocument } from '../../../shared/spikeDocument';
import type { EvidenceServiceDeps } from './dependencies';
import type { EvidenceSessionStore } from './sessionStore';
import { buildSpikeHtml, spikeIncludedSteps, type SpikeReportOptions } from './spikeReport';
import type { SpikeStore } from './spikeStore';

/** Nome base dos arquivos gerados: `spike_PROJETO-123` quando há chave do Jira, senão `spike`. */
export function spikeReportBase(doc: SpikeDocument, session: EvidenceSession): string {
  const key = doc.issueKey || guessJiraKey(session.task);
  const base = key ? `spike_${key}` : 'spike';
  return isValidEvidenceFileName(`${base}.html`) ? base : 'spike';
}

/** Gera o documento de Spike em HTML e PDF na pasta da sessão, pelo mesmo caminho do relatório de evidência. */
export class SpikeReportService {
  constructor(
    private readonly sessions: EvidenceSessionStore,
    private readonly spikes: SpikeStore,
    private readonly deps: Pick<EvidenceServiceDeps, 'renderPdf' | 'now'>
  ) {}

  private screenshotNames(doc: SpikeDocument, session: EvidenceSession): string[] {
    const dir = this.sessions.getSessionDir(session.id);
    const names = new Set<string>();
    for (const { step } of spikeIncludedSteps(doc, session)) {
      if (step.screenshot && isValidEvidenceFileName(step.screenshot) && fs.existsSync(path.join(dir, step.screenshot))) names.add(step.screenshot);
    }
    return [...names];
  }

  async generate(sessionId: string, withPdf: boolean, brand: Pick<SpikeReportOptions, 'footerText' | 'logo'> = {}): Promise<EvidenceReportFiles> {
    const session = this.sessions.get(sessionId);
    const doc = this.spikes.get(sessionId);
    const dir = this.sessions.getSessionDir(sessionId);
    const names = this.screenshotNames(doc, session);
    const opts: SpikeReportOptions = { ...brand, draft: spikePublishProblems(doc, session.steps.map((s) => s.id)).length > 0, generatedAt: this.deps.now?.() ?? new Date() };
    const base = spikeReportBase(doc, session);

    const embedded = new Map(
      await Promise.all(names.map(async (name): Promise<[string, string]> => [name, `data:image/png;base64,${(await fs.promises.readFile(path.join(dir, name))).toString('base64')}`]))
    );
    const html = path.join(dir, `${base}.html`);
    await fs.promises.writeFile(html, buildSpikeHtml(doc, session, embedded, opts), 'utf-8');
    if (!withPdf) return { html };

    // O PDF sai de uma cópia com os prints por referência: o Chromium carrega os arquivos em vez de decodificar um HTML enorme.
    const pdf = path.join(dir, `${base}.pdf`);
    const temp = path.join(dir, `${base}.pdf-origem.html`);
    try {
      await fs.promises.writeFile(temp, buildSpikeHtml(doc, session, new Map(names.map((n) => [n, n])), opts), 'utf-8');
      await fs.promises.writeFile(pdf, await this.deps.renderPdf(temp));
    } finally {
      await fs.promises.rm(temp, { force: true });
    }
    return { html, pdf };
  }
}
