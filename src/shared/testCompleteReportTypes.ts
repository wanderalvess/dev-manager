// Conteúdo de um arquivo exportado pelo módulo TestComplete, sem formato.
import type { TestCompleteCounts } from './testCompleteAnalysis';

export interface ReportColumn {
  title: string;
  numeric?: boolean;
  /** Data e nomes curtos: não quebram no meio. */
  short?: boolean;
}

/** HTML e Markdown mostram os mesmos blocos. Quebra de linha na célula é `\n`. */
export type ReportBlock =
  | { kind: 'section'; title: string }
  | { kind: 'subsection'; title: string }
  | { kind: 'step'; title: string }
  | { kind: 'text'; text: string }
  | { kind: 'list'; items: string[] }
  | { kind: 'code'; title: string; code: string }
  /** `counts` acompanha as linhas e vira a barra de resultado no HTML; no Markdown os números já estão nas colunas. */
  | { kind: 'table'; columns: ReportColumn[]; rows: string[][]; counts?: TestCompleteCounts[] };

export interface TestCompleteReport {
  title: string;
  blocks: ReportBlock[];
}
