import type { TableColumnInfo, TableConstraintDetail, TableDetails } from '../../../shared/types';
import type { ColumnExpression } from './sqlDmlBuilder';
import { columnFamily, isBinaryPlaceholder, isIsoUtc, isoToLocalText, parseDateText, toSqlLiteral, type LiteralContext } from '../../../shared/sqlLiteral';

export type RecordFormMode = 'insert' | 'duplicate' | 'edit';

export interface RecordField {
  text: string;
  /** NULL explícito. Em branco sem isto significa "não informar" (inserir) ou texto vazio (editar). */
  isNull: boolean;
}

export type RecordFields = Record<string, RecordField>;
type Row = Record<string, unknown>;

export interface RecordColumn extends TableColumnInfo {
  comment?: string;
  fk?: { table: string; column: string };
}

const EMPTY: RecordField = { text: '', isNull: false };

/** Junta a lista rápida de colunas com o que o catálogo traz depois: comentário, valor padrão e chave estrangeira. */
export function mergeColumns(columns: TableColumnInfo[], details: TableDetails | null): RecordColumn[] {
  if (!details?.success) return columns;
  const base: TableColumnInfo[] = columns.length > 0 ? columns : details.columns;
  const byName = new Map(details.columns.map((c) => [c.name, c]));
  const single = details.constraints.filter((c: TableConstraintDetail) => c.kind === 'FOREIGN KEY' && c.columns.length === 1 && c.refTable && c.refColumns?.length);
  const fks = new Map(single.map((c) => [c.columns[0], { table: withoutOwner(c.refTable!, details.owner), column: c.refColumns![0] }]));
  return base.map((c) => {
    const d = byName.get(c.name);
    return { ...c, type: d?.type ?? c.type, defaultValue: c.defaultValue ?? d?.defaultValue, comment: d?.comment, fk: fks.get(c.name) };
  });
}

function withoutOwner(table: string, owner: string | undefined): string {
  return owner && table.startsWith(`${owner}.`) ? table.slice(owner.length + 1) : table;
}

/** Valor da grade como texto do campo. `=` na frente é expressão SQL, então um texto que já começa assim ganha outro. */
export function fieldFromValue(value: unknown, type: string | undefined, convertIsoDates: boolean): RecordField {
  if (value === null || value === undefined) return { text: '', isNull: true };
  if (isBinaryPlaceholder(value)) return EMPTY;
  if (isIsoUtc(value) && convertIsoDates && ['date', 'timestamp'].includes(columnFamily(type))) {
    return { text: isoToLocalText(value).replace(/ 00:00:00$/, ''), isNull: false };
  }
  const text = typeof value === 'object' ? JSON.stringify(value) : String(value);
  return { text: text.startsWith('=') ? `=${text}` : text, isNull: false };
}

export function fieldsFromRow(row: Row, columns: TableColumnInfo[], convertIsoDates: boolean): RecordFields {
  const fields: RecordFields = {};
  for (const c of columns) if (c.name in row) fields[c.name] = fieldFromValue(row[c.name], c.type, convertIsoDates);
  return fields;
}

export const fieldOf = (fields: RecordFields, column: string): RecordField => fields[column] ?? EMPTY;

const sameField = (a: RecordField, b: RecordField) => a.isNull === b.isNull && a.text === b.text;

/** Texto do campo como SQL: `=SYSDATE` vira a expressão, `==abc` vira o texto "=abc". */
export function fieldToSql(field: RecordField, column: TableColumnInfo, ctx: LiteralContext): string {
  if (field.isNull) return 'NULL';
  if (field.text.startsWith('==')) return toSqlLiteral(field.text.slice(1), column.type, ctx);
  if (field.text.startsWith('=') && field.text.length > 1) return field.text.slice(1).trim();
  if (field.text === '' && columnFamily(column.type) !== 'text') return 'NULL';
  return toSqlLiteral(field.text, column.type, ctx);
}

/** Colunas que entram no comando: no INSERT as preenchidas; na edição só as que mudaram. */
export function changedExpressions(
  mode: RecordFormMode,
  columns: TableColumnInfo[],
  fields: RecordFields,
  original: RecordFields,
  ctx: LiteralContext
): ColumnExpression[] {
  return columns
    .filter((c) => {
      const field = fieldOf(fields, c.name);
      if (mode === 'edit') return !sameField(field, fieldOf(original, c.name));
      // Duplicar traz os NULL do registro de origem: só o NULL escolhido na tela interessa, o resto o banco já assume
      return field.text !== '' || (field.isNull && !fieldOf(original, c.name).isNull);
    })
    .map((c) => [c.name, fieldToSql(fieldOf(fields, c.name), c, ctx)]);
}

export const isRequiredColumn = (c: TableColumnInfo): boolean => c.nullable === false && !c.defaultValue;

/** Obrigatórias sem valor. Só avisa: o WinThor preenche muitas delas por trigger. */
export function missingRequired(mode: RecordFormMode, columns: TableColumnInfo[], fields: RecordFields): string[] {
  return columns
    .filter((c) => {
      const field = fieldOf(fields, c.name);
      if (mode === 'edit') return c.nullable === false && field.isNull;
      return isRequiredColumn(c) && (field.isNull || field.text === '');
    })
    .map((c) => c.name);
}

/** Problema visível antes de ir ao banco, ou null. */
export function fieldProblem(field: RecordField, column: TableColumnInfo): string | null {
  if (field.isNull || field.text === '' || (field.text.startsWith('=') && !field.text.startsWith('=='))) return null;
  const text = field.text.startsWith('==') ? field.text.slice(1) : field.text;
  const family = columnFamily(column.type);
  if (family === 'number') return /^-?\d+([.,]\d+)?([eE][+-]?\d+)?$/.test(text.trim()) ? null : 'Não é um número';
  if (family === 'date' || family === 'timestamp') {
    return parseDateText(text) || isIsoUtc(text) ? null : 'Use DD/MM/AAAA ou DD/MM/AAAA HH:MM';
  }
  const max = /^n?(?:var)?char2?\s*\((\d+)|^character(?: varying)?\s*\((\d+)/i.exec(column.type);
  const limit = Number(max?.[1] ?? max?.[2] ?? 0);
  return limit > 0 && text.length > limit ? `${text.length} caracteres; cabem ${limit}` : null;
}

export type RecordFieldFilter = 'essential' | 'filled' | 'all';

const WIDE_TABLE = 16;

/** Tabela larga abre só com a chave e as obrigatórias; na edição mostra tudo, porque o alvo pode ser qualquer uma. */
export function initialFieldFilter(mode: RecordFormMode, columns: TableColumnInfo[]): RecordFieldFilter {
  if (mode !== 'insert' || columns.length <= WIDE_TABLE) return 'all';
  return columns.some((c) => c.isPrimaryKey || isRequiredColumn(c)) ? 'essential' : 'all';
}

export function visibleColumns<T extends RecordColumn>(columns: T[], fields: RecordFields, filter: RecordFieldFilter, search: string): T[] {
  const term = search.trim().toLowerCase();
  // Procurar por nome vale para a tabela inteira, senão a coluna "some" por causa do filtro
  if (term) return columns.filter((c) => `${c.name} ${c.comment ?? ''}`.toLowerCase().includes(term));
  if (filter === 'all') return columns;
  return columns.filter((c) => {
    const filled = fieldOf(fields, c.name).text !== '';
    return filter === 'filled' ? filled : filled || c.isPrimaryKey || isRequiredColumn(c);
  });
}
