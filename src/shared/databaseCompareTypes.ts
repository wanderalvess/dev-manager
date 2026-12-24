import type { DatabaseConnectionConfig, TableColumnInfo } from './types';

/** Comparação de uma tabela (ou de um registro dela) entre dois lados. O Hub só lê os dois bancos. */
export type DbCompareSideName = 'source' | 'target';

export interface DbCompareSide {
  connection: DatabaseConnectionConfig;
  /** Valor fixo de colunas da chave (`CODFILIAL` 1 aqui, 2 lá); null procura a linha sem valor. O que só um lado fixa vale para os dois. */
  fixed: Record<string, string | null>;
}

export type DbCompareOperator = '=' | '>=' | '<=' | 'contains';

export interface DbCompareFilter {
  column: string;
  operator: DbCompareOperator;
  value: string;
}

export interface DbCompareRequest {
  table: string;
  source: DbCompareSide;
  target: DbCompareSide;
  /** Colunas que identificam a linha. Sem elas, vale a chave primária. */
  keyColumns?: string[];
  /** Condições iguais nos dois lados. */
  filters?: DbCompareFilter[];
}

export interface DbCompareChange {
  column: string;
  source: unknown;
  target: unknown;
}

export interface DbCompareDiff {
  /** Valores de `matchColumns`, na mesma ordem. */
  key: unknown[];
  changes: DbCompareChange[];
}

export type DbCompareFailure = 'invalid' | 'table-missing' | 'needs-key' | 'duplicate-key' | 'too-many-rows' | 'read-failed';

export interface DbCompareResult {
  success: boolean;
  error?: string;
  reason?: DbCompareFailure;
  /** Lado que falhou, quando a falha é de um só. */
  side?: DbCompareSideName;
  executionTimeMs: number;
  /** Colunas que existem nos dois lados e dá para comparar, na ordem da origem. */
  columns: TableColumnInfo[];
  keyColumns: string[];
  /** Parte da chave que casa as linhas: a chave sem o que cada lado fixou. Vazia quando a comparação é de um registro só. */
  matchColumns: string[];
  onlyInSource: string[];
  onlyInTarget: string[];
  /** Colunas de tipo que não dá para comparar (binário, XML). */
  skipped: string[];
  equal: number;
  different: DbCompareDiff[];
  /** Linhas que faltam no destino, só com as colunas preenchidas. */
  onlySource: Record<string, unknown>[];
  /** Linhas que faltam na origem, só com `matchColumns`. */
  onlyTarget: Record<string, unknown>[];
  /** Comparação de um registro só: a linha inteira de cada lado. */
  pair?: { source: Record<string, unknown> | null; target: Record<string, unknown> | null };
}
