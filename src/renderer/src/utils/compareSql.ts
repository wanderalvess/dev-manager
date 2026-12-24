import type { DbCompareResult } from '../../../shared/databaseCompareTypes';
import type { TableColumnInfo } from '../../../shared/types';
import { toSqlLiteral, type LiteralContext } from '../../../shared/sqlLiteral';
import type { CompareEntry } from './compareView';
import { buildInsertSql, buildUpdateSql, type ColumnExpression } from './sqlDmlBuilder';

export interface EqualizeInput {
  table: string;
  result: Pick<DbCompareResult, 'columns' | 'matchColumns' | 'skipped'>;
  entries: CompareEntry[];
  /** Valores que o destino fixou na chave (`CODFILIAL` 2): a linha criada ou alterada é a de lá. */
  targetFixed: Record<string, string | null>;
  /** Colunas da tabela no destino, com obrigatoriedade e valor padrão. */
  targetColumns: TableColumnInfo[];
  sourceName: string;
  targetName: string;
  ctx: LiteralContext;
}

const comment = (text: string): string => `-- ${text.replace(/\s+/g, ' ')}`;
const plural = (n: number, one: string, many: string): string => `${n.toLocaleString('pt-BR')} ${n === 1 ? one : many}`;

/**
 * SQL que deixa o destino igual à origem nas linhas escolhidas: UPDATE só do que mudou e INSERT do que falta.
 * Linha que só existe no destino fica de fora: apagar é decisão da pessoa.
 */
export function buildEqualizeSql({ table, result, entries, targetFixed, targetColumns, sourceName, targetName, ctx }: EqualizeInput): string {
  const types = new Map(result.columns.map((c) => [c.name, c.type]));
  const expression = (column: string, value: unknown): ColumnExpression => [column, toSqlLiteral(value, types.get(column), ctx)];
  const fixed = Object.entries(targetFixed).map(([column, value]) => expression(column, value));

  const updates = entries.filter((e) => e.kind === 'different');
  const inserts = entries.filter((e) => e.kind === 'onlySource' && e.row);

  const updateSql = updates.map((e) => {
    const where = [...result.matchColumns.map((c, i) => expression(c, e.key[i])), ...fixed];
    return buildUpdateSql(table, e.changes.map((c) => expression(c.column, c.source)), where, ctx.dialect);
  });

  const withDefault = new Set(targetColumns.filter((c) => c.defaultValue).map((c) => c.name));
  const insertSql = inserts.map((e) => {
    const row: Record<string, unknown> = { ...e.row, ...targetFixed };
    // Sem o NULL explícito, o banco poria o valor padrão numa coluna que na origem está vazia
    const columns = result.columns.map((c) => c.name).filter((name) => (row[name] ?? null) !== null || withDefault.has(name));
    return buildInsertSql(table, columns.map((c) => expression(c, row[c] ?? null)), ctx.dialect, inserts.length > 3 ? 'line' : 'block');
  });

  const compared = new Set(result.columns.map((c) => c.name));
  const unfilled = inserts.length > 0 ? targetColumns.filter((c) => c.nullable === false && !c.defaultValue && !compared.has(c.name)).map((c) => c.name) : [];
  const total = [updates.length > 0 && plural(updates.length, 'UPDATE', 'UPDATEs'), inserts.length > 0 && plural(inserts.length, 'INSERT', 'INSERTs')].filter(Boolean).join(' e ');
  const header = [
    comment(`Deixa ${table} em "${targetName}" igual a "${sourceName}": ${total}.`),
    comment(`Nada foi executado. Confira antes de rodar${updates.length + inserts.length > 1 ? ' com Script (F5)' : ''}.`),
    ...(inserts.length > 0 && result.skipped.length > 0 ? [comment(`Colunas não copiadas, porque o tipo não vira texto: ${result.skipped.join(', ')}.`)] : []),
    ...(unfilled.length > 0 ? [comment(`O destino exige valor em colunas que a origem não tem: ${unfilled.join(', ')}. Complete os INSERTs.`)] : [])
  ];
  return `${header.join('\n')}\n\n${[...updateSql, ...insertSql].join('\n\n')}\n`;
}
