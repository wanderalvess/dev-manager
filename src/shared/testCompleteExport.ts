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

export interface TestCompleteExportResult {
  savedPaths: string[];
  existingNames: string[];
}

/** `comparacao_SUITE.html` ou `execucao_SUITE.html`. O nome da suíte vem do log e pode trazer `\`, `:` ou `..`. */
export function exportFileName(runs: readonly Pick<TestCompleteRun, 'suite'>[], format: TestCompleteExportFormat): string {
  const suite = (runs[runs.length - 1]?.suite ?? '').replace(/[^\p{L}\p{N}_-]+/gu, '_').replace(/^_+|_+$/g, '').slice(0, 80);
  return `${runs.length > 1 ? 'comparacao' : 'execucao'}_${suite || 'suite'}.${EXTENSION[format]}`;
}
