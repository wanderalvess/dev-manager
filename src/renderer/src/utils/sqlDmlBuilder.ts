import type { TableColumnInfo } from '../../../shared/types';
import type { SqlDialect } from '../../../shared/sqlStatementUtils';
import { ROW_ID_COLUMN } from '../../../shared/rowIdentity';
import { isReservedSqlWord, quoteIdentifier, quoteTableName } from '../../../shared/sqlIdentifierUtils';
import { columnFamily, isBinaryPlaceholder, toSqlLiteral, type LiteralContext } from '../../../shared/sqlLiteral';

/** Coluna e o seu valor já como texto SQL (`'S'`, `10`, `SYSDATE`, `:NOME`). */
export type ColumnExpression = [column: string, sql: string];

export function buildSelectSql(table: string, dialect: SqlDialect, limit = 100): string {
  const name = quoteTableName(table, dialect);
  return dialect === 'oracle' ? `SELECT * FROM ${name} WHERE ROWNUM <= ${limit}` : `SELECT * FROM ${name} LIMIT ${limit}`;
}

export function buildCountSql(table: string, dialect: SqlDialect): string {
  return `SELECT COUNT(*) AS ${dialect === 'postgres' ? 'total' : 'TOTAL'} FROM ${quoteTableName(table, dialect)}`;
}

export function buildInsertSql(table: string, values: ColumnExpression[], dialect: SqlDialect, layout: 'block' | 'line' = 'block'): string {
  const columns = values.map(([c]) => quoteIdentifier(c, dialect));
  const literals = values.map(([, v]) => v);
  const name = quoteTableName(table, dialect);
  if (layout === 'line') return `INSERT INTO ${name} (${columns.join(', ')}) VALUES (${literals.join(', ')});`;
  return `INSERT INTO ${name} (\n  ${columns.join(',\n  ')}\n) VALUES (\n  ${literals.join(',\n  ')}\n);`;
}

/** Condições por igualdade; NULL vira `IS NULL` e a chave reservada `__ROWID__` vira a pseudo-coluna do banco. */
function whereClause(where: ColumnExpression[], dialect: SqlDialect): string {
  return where
    .map(([column, value]) => {
      if (column === ROW_ID_COLUMN) return `${dialect === 'oracle' ? 'ROWID' : 'ctid'} = ${value}`;
      const name = quoteIdentifier(column, dialect);
      return value === 'NULL' ? `${name} IS NULL` : `${name} = ${value}`;
    })
    .join('\n   AND ');
}

export function buildUpdateSql(table: string, changes: ColumnExpression[], where: ColumnExpression[], dialect: SqlDialect): string {
  if (where.length === 0) throw new Error('UPDATE sem chave: não dá para identificar a linha.');
  const set = changes.map(([c, v]) => `${quoteIdentifier(c, dialect)} = ${v}`).join(',\n       ');
  return `UPDATE ${quoteTableName(table, dialect)}\n   SET ${set}\n WHERE ${whereClause(where, dialect)};`;
}

export function buildDeleteSql(table: string, where: ColumnExpression[], dialect: SqlDialect): string {
  if (where.length === 0) throw new Error('DELETE sem chave: não dá para identificar a linha.');
  return `DELETE FROM ${quoteTableName(table, dialect)}\n WHERE ${whereClause(where, dialect)};`;
}

/** `SELECT * ... WHERE coluna = valor`, para conferir um registro. */
export function buildLookupSql(table: string, where: ColumnExpression[], dialect: SqlDialect): string {
  return `SELECT * FROM ${quoteTableName(table, dialect)}\n WHERE ${whereClause(where, dialect)}`;
}

// ---------------------------------------------------------------------------
// Modelos com parâmetros: ao executar, o editor pergunta o valor de cada `:COLUNA`
// ---------------------------------------------------------------------------

const MAX_TEMPLATE_COLUMNS = 12;

function bindFor(column: TableColumnInfo, dialect: SqlDialect): string {
  const base = column.name.replace(/[^A-Za-z0-9_]/g, '_');
  // Oracle recusa palavra reservada como bind (ORA-01745), e bind não pode começar com número ou `_`
  const name = isReservedSqlWord(base) || !/^[A-Za-z]/.test(base) ? `P_${base}` : base;
  if (dialect === 'oracle' && columnFamily(column.type) === 'date') return `TO_DATE(:${name}, 'DD/MM/YYYY')`;
  return `:${name}`;
}

const isRequired = (c: TableColumnInfo) => c.nullable === false && !c.defaultValue;

function keyColumnsOf(columns: TableColumnInfo[]): TableColumnInfo[] {
  const pk = columns.filter((c) => c.isPrimaryKey);
  return pk.length > 0 ? pk : columns.slice(0, 1);
}

/** INSERT com as colunas da tabela (tabela larga: só a chave e as obrigatórias). */
export function buildInsertTemplate(table: string, columns: TableColumnInfo[], dialect: SqlDialect): string {
  const usable = columns.filter((c) => columnFamily(c.type) !== 'binary');
  const essential = usable.filter((c) => c.isPrimaryKey || isRequired(c));
  const chosen = usable.length <= MAX_TEMPLATE_COLUMNS || essential.length === 0 ? usable.slice(0, MAX_TEMPLATE_COLUMNS) : essential;
  const left = columns.length - chosen.length;
  const sql = buildInsertSql(table, chosen.map((c) => [c.name, bindFor(c, dialect)]), dialect);
  return left > 0 ? `-- ${left} coluna(s) opcional(is) de fora: acrescente as que precisar\n${sql}` : sql;
}

export function buildUpdateTemplate(table: string, columns: TableColumnInfo[], dialect: SqlDialect): string {
  const keys = keyColumnsOf(columns);
  const editable = columns.filter((c) => !keys.includes(c) && columnFamily(c.type) !== 'binary');
  const chosen = editable.length <= MAX_TEMPLATE_COLUMNS ? editable : editable.slice(0, 3);
  const set = chosen.length > 0 ? chosen : keys;
  const sql = buildUpdateSql(
    table,
    set.map((c) => [c.name, bindFor(c, dialect)]),
    keys.map((c) => [c.name, bindFor(c, dialect)]),
    dialect
  );
  const left = editable.length - chosen.length;
  return left > 0 ? `-- ${left} coluna(s) fora do SET: deixe só as que vai alterar\n${sql}` : sql;
}

export function buildDeleteTemplate(table: string, columns: TableColumnInfo[], dialect: SqlDialect): string {
  return buildDeleteSql(table, keyColumnsOf(columns).map((c) => [c.name, bindFor(c, dialect)]), dialect);
}

export function buildSelectTemplate(table: string, columns: TableColumnInfo[], dialect: SqlDialect): string {
  const list = columns.map((c) => quoteIdentifier(c.name, dialect)).join(',\n       ');
  const name = quoteTableName(table, dialect);
  const tail = dialect === 'oracle' ? ' WHERE ROWNUM <= 100' : ' LIMIT 100';
  return `SELECT ${list}\n  FROM ${name}\n${tail}`;
}

// ---------------------------------------------------------------------------
// A partir de linhas do resultado
// ---------------------------------------------------------------------------

type Row = Record<string, unknown>;

/** Colunas e valores de uma linha; binários ficam de fora, porque a grade só mostra o tamanho deles. */
export function rowToExpressions(row: Row, columns: string[], types: Record<string, string | undefined>, ctx: LiteralContext): ColumnExpression[] {
  return columns
    .filter((c) => columnFamily(types[c]) !== 'binary' && !isBinaryPlaceholder(row[c]))
    .map((c) => [c, toSqlLiteral(row[c], types[c], ctx)]);
}

export function rowsToInsertScript(
  table: string,
  rows: Row[],
  columns: string[],
  types: Record<string, string | undefined>,
  ctx: LiteralContext
): string {
  return rows.map((row) => buildInsertSql(table, rowToExpressions(row, columns, types, ctx), ctx.dialect, 'line')).join('\n');
}

export function rowToUpdateSql(
  table: string,
  row: Row,
  columns: string[],
  keyColumns: string[],
  types: Record<string, string | undefined>,
  ctx: LiteralContext
): string {
  const where: ColumnExpression[] = keyColumns.map((k) => [k, toSqlLiteral(row[k], types[k], ctx)]);
  const changes = rowToExpressions(row, columns, types, ctx).filter(([c]) => !keyColumns.includes(c));
  return buildUpdateSql(table, changes.length > 0 ? changes : where, where, ctx.dialect);
}

/** SQL que a própria tela gerou (ou a consulta inicial): pode ser trocado sem perder nada que a pessoa escreveu. */
export function isDisposableSql(sql: string): boolean {
  const text = sql.trim().replace(/;$/, '');
  if (!text) return true;
  if (/^SELECT 1( FROM DUAL)?$/i.test(text)) return true;
  return /^SELECT (\*|COUNT\(\*\) AS TOTAL) FROM [^\s,;()]+( WHERE ROWNUM <= 100| LIMIT 100)?$/i.test(text);
}
