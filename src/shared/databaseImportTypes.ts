/** Coluna de destino da importação. */
export interface DbImportColumn {
  name: string;
  type: string;
  /** Expressão SQL igual para todas as linhas (`SYSDATE`). A coluna fica fora de `rows`. */
  expression?: string;
}

/**
 * Um lote de linhas. Os valores já vêm no formato do banco: número com ponto decimal e sem milhar, data como
 * `AAAA-MM-DD HH:MM:SS`. Eles seguem a ordem das colunas sem `expression`.
 */
export interface DbImportBatch {
  table: string;
  columns: DbImportColumn[];
  rows: Array<Array<string | null>>;
}

export interface DbImportRowError {
  /** Posição da linha no lote, a partir de 0. */
  index: number;
  message: string;
}

export interface DbImportBatchResult {
  /** Verdadeiro só quando todas as linhas entraram. A transação continua aberta nos dois casos. */
  success: boolean;
  inserted: number;
  rowErrors: DbImportRowError[];
  /** Falha do lote inteiro (tabela que não existe, conexão perdida, somente leitura). */
  error?: string;
}

/** Erros de linha que valem a pena mostrar de uma vez: passou disso, o problema é o arquivo. */
export const MAX_IMPORT_ROW_ERRORS = 50;
