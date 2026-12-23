// "Rodar e comparar" do TestComplete: o que pode rodar e como o resultado é confrontado com o esperado.
import { compareEvidenceTables, normalizeCell } from './evidenceTable';
import { splitSqlStatements } from './sqlSplitUtils';
import { classifySqlStatement } from './sqlStatementUtils';
import { checkedColumns } from './testCompleteStepSummary';
import type { TestCompleteTable } from './testCompleteStepTypes';
import { fillUnknowns, unknownNames } from './testCompleteUnknown';

export const MAX_CHECK_ROWS = 200;

export interface TestCompleteCheckRequest {
  projectId: string;
  scenarioId: string;
  /** Número do passo e posição da consulta nele. A tela nunca manda o SQL. */
  step: number;
  query: number;
  values: Record<string, string>;
}

export interface TestCompleteCheckCell {
  expected: string;
  /** null: a coluna ou a linha não veio na consulta. */
  got: string | null;
  ok: boolean;
}

export interface TestCompleteCheckResult {
  sql: string;
  /** Nome da conexão do Hub em que rodou. */
  connection: string;
  rowCount: number;
  truncated: boolean;
  /** Planilha e aba de onde veio o esperado. */
  source: string;
  passed: boolean;
  problems: string[];
  columns: string[];
  /** Uma linha por linha esperada, na ordem das colunas. */
  rows: TestCompleteCheckCell[][];
}

/** Uma ligação vale para uma conexão do script dentro de uma pasta configurada. */
export const linkKey = (projectId: string, connection: string): string => `${projectId}:${connection.toLowerCase()}`;

/** O Hub não conecta em Firebird: nessas conexões o SQL fica só para copiar. */
export const isFirebird = (database: string): boolean => /\.(gdb|fdb)\s*$/i.test(database);

/** O valor entra no texto do SQL: nada de aspas, parênteses, `;` nem comentário. */
const SAFE_VALUE = /^[\p{L}\p{N} _.,:/-]*$/u;

/** Um só comando, de consulta. `SELECT ... INTO` cria tabela no PostgreSQL e fica de fora. */
function isSingleSelect(sql: string): boolean {
  const statements = splitSqlStatements(sql);
  if (statements.length !== 1 || classifySqlStatement(statements[0].text) !== 'select') return false;
  return !/\bINTO\b/i.test(sql.replace(/'(?:''|[^'])*'/g, "''"));
}

export type CheckSql = { sql: string; error: null } | { sql: null; error: string };

/** SQL pronto para rodar, ou o motivo de não poder. */
export function checkSql(sql: string, values: ReadonlyMap<string, string>): CheckSql {
  const names = unknownNames(sql);
  const missing = names.filter((name) => !values.get(name));
  if (missing.length > 0) return { sql: null, error: `Falta informar: ${missing.join(', ')}.` };
  const unsafe = names.find((name) => !SAFE_VALUE.test(values.get(name) ?? '') || values.get(name)?.includes('--'));
  if (unsafe) return { sql: null, error: `O valor de “${unsafe}” tem caracteres que não podem entrar em um SQL.` };
  const filled = fillUnknowns(sql, values);
  return isSingleSelect(filled) ? { sql: filled, error: null } : { sql: null, error: 'O Hub só roda um SELECT, e este comando não é um.' };
}

/** A aba do passo que mais tem colunas em comum com o resultado; no empate, a da mesma posição da consulta. */
export function pickExpected(tables: readonly TestCompleteTable[], columns: readonly string[], index: number): TestCompleteTable | null {
  const usable = tables.filter((table) => !table.problem && table.rows.length > 0);
  if (usable.length === 0) return null;
  const returned = new Set(columns.map((c) => c.toUpperCase()));
  const score = (table: TestCompleteTable) => checkedColumns(table).columns.filter((c) => returned.has(c.toUpperCase())).length;
  const preferred = usable.includes(tables[index]) ? tables[index] : usable[0];
  return usable.reduce((best, table) => (score(table) > score(best) ? table : best), preferred);
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
const two = (n: number) => String(n).padStart(2, '0');

/** Valor do banco como texto; data no formato das planilhas, sem a hora quando é meia-noite. */
export function cellOf(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  const text = String(value);
  if (!ISO_DATE.test(text)) return text;
  const date = new Date(text);
  const day = `${two(date.getDate())}/${two(date.getMonth() + 1)}/${date.getFullYear()}`;
  const time = `${two(date.getHours())}:${two(date.getMinutes())}:${two(date.getSeconds())}`;
  return time === '00:00:00' ? day : `${day} ${time}`;
}

export function compareCheck(
  table: TestCompleteTable,
  values: ReadonlyMap<string, string>,
  columns: readonly string[],
  rows: readonly Record<string, unknown>[]
): Pick<TestCompleteCheckResult, 'source' | 'passed' | 'problems' | 'columns' | 'rows'> {
  const checked = checkedColumns(table);
  const expected = { columns: checked.columns, rows: checked.rows.map((row) => row.map((cell) => fillUnknowns(cell, values))) };
  const actual = { columns: [...columns], rows: rows.map((row) => columns.map((column) => cellOf(row[column]))) };
  const { passed, problems, cells } = compareEvidenceTables(expected, actual);
  const at = expected.columns.map((c) => actual.columns.findIndex((a) => a.toUpperCase() === c.toUpperCase()));
  return {
    source: `${table.file}, aba ${table.sheet}`,
    passed,
    problems,
    columns: expected.columns,
    rows: expected.rows.map((row, r) =>
      row.map((want, c) => {
        const got = at[c] < 0 ? null : (actual.rows[r]?.[at[c]] ?? null);
        return { expected: want, got, ok: got !== null && (cells[r]?.[at[c]]?.status === 'ok' || normalizeCell(got) === normalizeCell(want)) };
      })
    )
  };
}
