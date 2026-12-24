import type { TableColumnInfo } from '../../../shared/types';
import type { SqlDialect } from '../../../shared/sqlStatementUtils';
import { quoteIdentifier, quoteTableName } from '../../../shared/sqlIdentifierUtils';
import { columnFamily } from '../../../shared/sqlLiteral';

export const FK_LOOKUP_LIMIT = 50;
const DESCRIPTION_COLUMNS = 2;

/** Coluna da chave e, para reconhecer o registro, as primeiras colunas de texto da tabela pai (nome, título...). */
export function fkLookupColumns(keyColumn: string, columns: TableColumnInfo[]): string[] {
  const texts = columns.filter((c) => c.name !== keyColumn && columnFamily(c.type) === 'text' && !/^char(acter)?\s*\(1\)|clob|json|xml/i.test(c.type));
  return [keyColumn, ...texts.slice(0, DESCRIPTION_COLUMNS).map((c) => c.name)];
}

function contains(column: string, term: string, dialect: SqlDialect): string {
  const pattern = `'%${term.replace(/'/g, "''")}%'`;
  if (dialect === 'postgres') return `CAST(${column} AS TEXT) ILIKE ${pattern}`;
  if (dialect === 'mysql') return `CAST(${column} AS CHAR) LIKE ${pattern.replace(/\\/g, '\\\\')}`;
  return `UPPER(${column}) LIKE UPPER(${pattern})`;
}

/** Consulta que procura o termo na chave e nas descrições da tabela pai. */
export function buildFkLookupSql(table: string, lookupColumns: string[], term: string, dialect: SqlDialect): string {
  const names = lookupColumns.map((c) => quoteIdentifier(c, dialect));
  const clean = term.trim();
  const filter = clean ? names.map((n) => contains(n, clean, dialect)).join(' OR ') : '';
  const select = `SELECT ${names.join(', ')} FROM ${quoteTableName(table, dialect)}`;
  if (dialect === 'oracle') return `${select} WHERE ${filter ? `(${filter}) AND ` : ''}ROWNUM <= ${FK_LOOKUP_LIMIT}`;
  return `${select}${filter ? ` WHERE ${filter}` : ''} ORDER BY ${names[0]} LIMIT ${FK_LOOKUP_LIMIT}`;
}
