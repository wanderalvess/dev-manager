import fs from 'fs';
import path from 'path';
import {
  exportFileName,
  stepFileName,
  TEST_COMPLETE_EXPORT_FORMATS,
  TEST_COMPLETE_STEP_FORMATS,
  type TestCompleteExportFormat,
  type TestCompleteExportRequest,
  type TestCompleteExportResult,
  type TestCompleteStepExportRequest,
  type TestCompleteStepFormat
} from '../../../shared/testCompleteExport';
import { isSafeLocalPath } from '../../utils/security';
import { buildTestCompleteReport } from './report/reportBlocks';
import { renderReportHtml } from './report/reportHtml';
import { renderReportJson } from './report/reportJson';
import { renderReportMarkdown } from './report/reportMarkdown';
import { writeWhole } from './writeWhole';

const exists = (target: string) => fs.promises.access(target).then(() => true, () => false);

/** Grava na pasta escolhida o resultado da análise dos logs ou o passo a passo de cenários. */
export class TestCompleteExportService {
  private readonly saved = new Set<string>();

  constructor(private readonly now: () => Date = () => new Date()) {}

  async export(request: TestCompleteExportRequest): Promise<TestCompleteExportResult> {
    const { runs, areaLevels, directory, overwrite } = request;
    const formats = TEST_COMPLETE_EXPORT_FORMATS.filter((format) => request.formats.includes(format));
    if (runs.length === 0) throw new Error('Não há resultado para exportar.');
    const render = this.createRenderer(request, areaLevels);
    return this.write(directory, overwrite, formats.map((format) => ({ name: exportFileName(runs, format), render: () => render(format) })));
  }

  /** O passo a passo de um cenário ou de um roteiro, em HTML e Markdown. */
  async exportSteps({ report, name, directory, overwrite, formats }: TestCompleteStepExportRequest): Promise<TestCompleteExportResult> {
    if (!report?.blocks?.length) throw new Error('Não há passo a passo para exportar.');
    const chosen = TEST_COMPLETE_STEP_FORMATS.filter((format) => formats.includes(format));
    const render = (format: TestCompleteStepFormat) => () => (format === 'html' ? renderReportHtml(report) : renderReportMarkdown(report));
    return this.write(directory, overwrite, chosen.map((format) => ({ name: stepFileName(name, format), render: render(format) })));
  }

  private async write(directory: string, overwrite: boolean, files: { name: string; render: () => string }[]): Promise<TestCompleteExportResult> {
    if (files.length === 0) throw new Error('Escolha ao menos um formato.');
    await checkDirectory(directory);
    const targets = files.map(({ name, render }) => ({ render, filePath: path.join(directory, name) }));
    if (!overwrite) {
      const found = await Promise.all(targets.map(({ filePath }) => exists(filePath)));
      const existingNames = targets.filter((_, i) => found[i]).map(({ filePath }) => path.basename(filePath));
      if (existingNames.length > 0) return { savedPaths: [], existingNames };
    }
    const savedPaths: string[] = [];
    for (const { render, filePath } of targets) {
      try {
        await writeWhole(filePath, render());
      } catch (err) {
        const before = savedPaths.length > 0 ? ` Já gravados: ${savedPaths.map((p) => path.basename(p)).join(', ')}.` : '';
        throw new Error(`Não foi possível gravar ${path.basename(filePath)}. ${describeWriteProblem(err)}${before}`);
      }
      this.saved.add(filePath);
      savedPaths.push(filePath);
    }
    return { savedPaths, existingNames: [] };
  }

  /** Só abre o que este serviço gravou: o caminho volta da tela, e abrir qualquer um executaria um programa. */
  wasSaved(filePath: string): boolean {
    return this.saved.has(filePath);
  }

  private createRenderer({ runs }: TestCompleteExportRequest, areaLevels: number): (format: TestCompleteExportFormat) => string {
    const report = buildTestCompleteReport(runs, areaLevels, this.now());
    return (format) => {
      if (format === 'html') return renderReportHtml(report);
      return format === 'markdown' ? renderReportMarkdown(report) : renderReportJson(runs);
    };
  }
}

async function checkDirectory(directory: string): Promise<void> {
  if (!isSafeLocalPath(directory) || !path.isAbsolute(directory)) {
    throw new Error('O Hub não grava direto em pasta de rede (\\\\servidor). Escolha uma pasta desta máquina.');
  }
  const stats = await fs.promises.stat(directory).catch(() => null);
  if (!stats?.isDirectory()) throw new Error('A pasta não foi encontrada. Escolha outra.');
}

function describeWriteProblem(err: unknown): string {
  const code = (err as NodeJS.ErrnoException | null)?.code;
  if (code === 'ENOSPC') return 'O disco está cheio.';
  if (code === 'EACCES' || code === 'EPERM' || code === 'EBUSY') {
    return 'Feche o arquivo, se ele estiver aberto em outro programa, ou escolha uma pasta em que você possa gravar.';
  }
  return err instanceof Error ? err.message : String(err);
}
