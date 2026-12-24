import type { SqlDialect } from './sqlStatementUtils';

const SIMPLE: Record<SqlDialect, RegExp> = {
  // PostgreSQL dobra para minúsculas: só é "simples" quem já está em minúsculas
  postgres: /^[a-z_][a-z0-9_$]*$/,
  // Oracle dobra para maiúsculas
  oracle: /^[A-Z][A-Z0-9_$#]*$/,
  mysql: /^[A-Za-z_][A-Za-z0-9_$]*$/
};

const RESERVED = new Set([
  'access', 'add', 'all', 'alter', 'and', 'any', 'as', 'asc', 'between', 'by', 'char', 'check', 'column', 'comment', 'create',
  'current', 'date', 'default', 'delete', 'desc', 'distinct', 'drop', 'else', 'end', 'exists', 'file', 'float', 'for', 'from',
  'grant', 'group', 'having', 'in', 'index', 'initial', 'insert', 'integer', 'into', 'is', 'key', 'level', 'like', 'limit',
  'lock', 'long', 'mode', 'not', 'null', 'number', 'of', 'offset', 'on', 'option', 'or', 'order', 'primary', 'raw', 'references',
  'resource', 'row', 'rowid', 'rownum', 'rows', 'select', 'session', 'set', 'share', 'size', 'smallint', 'start', 'sysdate',
  'table', 'then', 'to', 'trigger', 'uid', 'union', 'unique', 'update', 'user', 'values', 'varchar', 'varchar2', 'view', 'when',
  'where', 'with'
]);

/** Palavra que o banco não aceita solta como nome de coluna nem como nome de bind (ORA-01745). */
export function isReservedSqlWord(word: string): boolean {
  return RESERVED.has(word.toLowerCase());
}

/** Nome de uma coluna (ou parte de um nome) pronto para usar num SQL, com aspas só quando o banco exige. */
export function quoteIdentifier(part: string, dialect: SqlDialect): string {
  const needsQuote = !SIMPLE[dialect].test(part) || RESERVED.has(part.toLowerCase());
  if (!needsQuote) return part;
  if (dialect === 'mysql') return `\`${part.replace(/`/g, '``')}\``;
  return `"${part.replace(/"/g, '""')}"`;
}

/**
 * Nome como a pessoa escreveu num SQL → como o banco o guarda. Sem aspas, o Oracle passa para maiúsculas e o PostgreSQL
 * para minúsculas; entre aspas vale o que está escrito. Aceita `schema.tabela` e devolve sem aspas.
 */
export function foldIdentifier(name: string, dialect: SqlDialect): string {
  return name
    .split('.')
    .map((raw) => {
      const part = raw.trim();
      if (/^["`]/.test(part)) return part.replace(/["`]/g, '');
      if (dialect === 'oracle') return part.toUpperCase();
      return dialect === 'postgres' ? part.toLowerCase() : part;
    })
    .join('.');
}

/**
 * Nome de tabela pronto para usar num SQL. `public.Clientes` no PostgreSQL só funciona como `public."Clientes"`:
 * sem aspas o banco dobra para minúsculas e acusa que a relação não existe. Nomes comuns ficam como estão.
 * Aceita `schema.tabela`: cada parte é tratada separadamente.
 */
export function quoteTableName(name: string, dialect: SqlDialect): string {
  return name
    .split('.')
    .map((part) => (part.startsWith('"') || part.startsWith('`') ? part : quoteIdentifier(part, dialect)))
    .join('.');
}
