import fs from 'fs';
import path from 'path';
import {
  exportFileName,
  TEST_COMPLETE_EXPORT_FORMATS,
  type TestCompleteExportFormat,
  type TestCompleteExportRequest,
  type TestCompleteExportResult
} from '../../../shared/testCompleteExport';
import { isSafeLocalPath } from '../../utils/security';
import { buildTestCompleteReport } from './report/reportBlocks';
import { renderReportHtml } from './report/reportHtml';
import { renderReportJson } from './report/reportJson';
import { renderReportMarkdown } from './report/reportMarkdown';

const exists = (target: string) => fs.promises.access(target).then(() => true, () => false);

/** Grava o resultado da análise em HTML, Markdown e JSON na pasta escolhida. */
export class TestCompleteExportService {
  private readonly saved = new Set<string>();

  constructor(private readonly now: () => Date = () => new Date()) {}

  async export(request: TestCompleteExportRequest): Promise<TestCompleteExportResult> {
    const { runs, areaLevels, directory, overwrite } = request;
    const formats = TEST_COMPLETE_EXPORT_FORMATS.filter((format) => request.formats.includes(format));
    if (runs.length === 0) throw new Error('Não há resultado para exportar.');
    if (formats.length === 0) throw new Error('Escolha ao menos um formato.');
    await checkDirectory(directory);

    const targets = formats.map((format) => ({ format, filePath: path.join(directory, exportFileName(runs, format)) }));
    if (!overwrite) {
      const found = await Promise.all(targets.map(({ filePath }) => exists(filePath)));
      const existingNames = targets.filter((_, i) => found[i]).map(({ filePath }) => path.basename(filePath));
      if (existingNames.length > 0) return { savedPaths: [], existingNames };
    }

    const render = this.createRenderer(request, areaLevels);
    const savedPaths: string[] = [];
    for (const { format, filePath } of targets) {
      try {
        await writeWhole(filePath, render(format));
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

/** Grava ao lado e troca no fim: se faltar espaço no meio, o relatório anterior continua inteiro. */
async function writeWhole(filePath: string, content: string): Promise<void> {
  const partial = `${filePath}.parcial`;
  try {
    await fs.promises.writeFile(partial, content, 'utf-8');
    await fs.promises.rename(partial, filePath);
  } catch (err) {
    await fs.promises.rm(partial, { force: true }).catch(() => undefined);
    throw err;
  }
}

function describeWriteProblem(err: unknown): string {
  const code = (err as NodeJS.ErrnoException | null)?.code;
  if (code === 'ENOSPC') return 'O disco está cheio.';
  if (code === 'EACCES' || code === 'EPERM' || code === 'EBUSY') {
    return 'Feche o arquivo, se ele estiver aberto em outro programa, ou escolha uma pasta em que você possa gravar.';
  }
  return err instanceof Error ? err.message : String(err);
}
