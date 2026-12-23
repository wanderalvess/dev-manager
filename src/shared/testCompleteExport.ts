import type { TestCompleteReport } from './testCompleteReportTypes';
import type { TestCompleteRun } from './testCompleteTypes';

export const TEST_COMPLETE_EXPORT_FORMATS = ['html', 'markdown', 'json'] as const;
export type TestCompleteExportFormat = (typeof TEST_COMPLETE_EXPORT_FORMATS)[number];

const EXTENSION: Record<TestCompleteExportFormat, string> = { html: 'html', markdown: 'md', json: 'json' };

export interface TestCompleteExportRequest {
  /** Da mais antiga para a mais nova, como a análise devolve. */
  runs: TestCompleteRun[];
  areaLevels: number;
  formats: TestCompleteExportFormat[];
  directory: string;
  /** Falso: se algum arquivo já existir, nada é gravado e a resposta diz quais são. */
  overwrite: boolean;
}

export type TestCompleteStepFormat = Exclude<TestCompleteExportFormat, 'json'>;
export const TEST_COMPLETE_STEP_FORMATS: TestCompleteStepFormat[] = ['html', 'markdown'];

/** Exportação do passo a passo: a tela monta o conteúdo, para as frases serem as mesmas que a pessoa vê. */
export interface TestCompleteStepExportRequest {
  report: TestCompleteReport;
  /** Vai no nome do arquivo. */
  name: string;
  formats: TestCompleteStepFormat[];
  directory: string;
  overwrite: boolean;
}

export interface TestCompleteExportResult {
  savedPaths: string[];
  existingNames: string[];
}

/** Nome que vem do log ou do projeto e pode trazer `\`, `:` ou `..`. */
const safeName = (name: string): string => name.replace(/[^\p{L}\p{N}_-]+/gu, '_').replace(/^_+|_+$/g, '').slice(0, 80);

/** `comparacao_SUITE.html` ou `execucao_SUITE.html`. */
export function exportFileName(runs: readonly Pick<TestCompleteRun, 'suite'>[], format: TestCompleteExportFormat): string {
  return `${runs.length > 1 ? 'comparacao' : 'execucao'}_${safeName(runs[runs.length - 1]?.suite ?? '') || 'suite'}.${EXTENSION[format]}`;
}

export const stepFileName = (name: string, format: TestCompleteStepFormat): string => `passo-a-passo_${safeName(name) || 'cenario'}.${EXTENSION[format]}`;
