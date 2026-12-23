import { mainTable } from './testCompleteSql';
import type { TestCompleteScenarioSteps, TestCompleteTable } from './testCompleteStepTypes';

/** Colunas que ligam as abas entre si. A automação não as compara com o banco. */
const LINK_COLUMNS = new Set(['ID', 'DADOSID']);

/** Tabela só com as colunas que a automação confere. */
export function checkedColumns(table: TestCompleteTable): TestCompleteTable {
  const kept = table.columns.flatMap((column, i) => (LINK_COLUMNS.has(column.toUpperCase()) ? [] : [i]));
  return { ...table, columns: kept.map((i) => table.columns[i]), rows: table.rows.map((row) => kept.map((i) => row[i] ?? '')) };
}

/** Resumo de um cenário para a lista da biblioteca. */
export interface TestCompleteStepSummary {
  steps: number;
  screenSteps: number;
  /** Tabelas do banco conferidas, em maiúsculas. */
  checkedTables: string[];
  /** Todas as tabelas citadas pelos comandos, para a busca. */
  tables: string[];
  changesData: boolean;
  connections: string[];
  workbooks: string[];
  /** Trechos que o Hub não leu, planilhas com problema e limites atingidos. */
  gaps: number;
}

const unique = (values: string[]): string[] => [...new Set(values)].sort((a, b) => a.localeCompare(b, 'pt-BR'));

/** Um comando que altera não tem FROM: a tabela dele está na consulta de conferência que vem junto. */
const tablesOf = (queries: { sql: string; previewSql: string | null }[]): string[] => [
  ...new Set(queries.map((q) => mainTable(q.previewSql ?? q.sql)).filter((t): t is string => t !== null))
];

export function summarizeSteps({ steps, tables, notices }: TestCompleteScenarioSteps): TestCompleteStepSummary {
  const queries = steps.flatMap((step) => step.queries);
  const checks = steps.filter((step) => step.kind === 'check').flatMap((step) => step.queries);
  return {
    steps: steps.length,
    screenSteps: steps.filter((step) => step.kind === 'screen').length,
    checkedTables: tablesOf(checks),
    tables: tablesOf(queries),
    changesData: queries.some((q) => q.changesData),
    connections: unique(queries.map((q) => q.connection)),
    workbooks: unique(tables.map((t) => t.file)),
    gaps: [...notices, ...steps.flatMap((s) => s.notices)].filter((n) => ['unread', 'sheet', 'limit'].includes(n.kind)).length
  };
}
