import type { DbForeignKey, DbSchemaRelations } from '../../../shared/types';
import { buildLookupSql, type ColumnExpression } from './sqlDmlBuilder';
import { isBinaryPlaceholder, toSqlLiteral, type LiteralContext } from '../../../shared/sqlLiteral';

/** Ligação de um registro com outra tabela. */
export interface RecordLink {
  table: string;
  /** Coluna da outra tabela e a coluna desta linha de onde sai o valor. */
  match: Array<{ column: string; from: string }>;
  /**
   * `declared`: chave estrangeira do banco. `guessed`: o banco não declara, mas o nome da coluna indica. O WinThor é quase
   * todo assim: PCPEDC, PCPEDI e PCMOV não têm nenhuma chave estrangeira.
   */
  origin: 'declared' | 'guessed';
  /** Linhas da outra tabela segundo as estatísticas; null quando o banco não sabe. */
  rows: number | null;
}

export interface RelationIndex {
  schema?: string;
  rowEstimates: Record<string, number | null>;
  ownKey: Map<string, string>;
  tablesByKey: Map<string, string[]>;
  fksFrom: Map<string, DbForeignKey[]>;
  fksTo: Map<string, DbForeignKey[]>;
  /** Coluna → destinos das chaves declaradas que usam esse nome (`CODFILIAL` → `PCFILIAL.CODIGO`, 32 vezes). */
  taught: Map<string, Map<string, { table: string; column: string; votes: number }>>;
}

/** Nome que é chave em tabelas demais (ID, CODIGO) não diz de qual delas se trata. */
const GENERIC_KEY_LIMIT = 25;

function push<K, V>(map: Map<K, V[]>, key: K, value: V): void {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}

export function indexRelations(raw: DbSchemaRelations): RelationIndex {
  const index: RelationIndex = {
    schema: raw.schema,
    rowEstimates: raw.rowEstimates,
    ownKey: new Map(raw.keys.map((k) => [k.table, k.column])),
    tablesByKey: new Map(),
    fksFrom: new Map(),
    fksTo: new Map(),
    taught: new Map()
  };
  for (const k of raw.keys) push(index.tablesByKey, k.column, k.table);
  for (const fk of raw.foreignKeys) {
    push(index.fksFrom, fk.table, fk);
    push(index.fksTo, fk.refTable, fk);
    // Chave composta não ensina: nela, NUMPED aponta para tabelas que só existem junto com a outra coluna
    if (fk.columns.length !== 1) continue;
    const targets = index.taught.get(fk.columns[0]) ?? new Map();
    const id = `${fk.refTable}|${fk.refColumns[0]}`;
    const target = targets.get(id) ?? { table: fk.refTable, column: fk.refColumns[0], votes: 0 };
    target.votes++;
    index.taught.set(fk.columns[0], targets.set(id, target));
  }
  return index;
}

/** Nome da tabela do SELECT como o catálogo o guarda: sem o dono no Oracle e no MySQL, com o schema no PostgreSQL. */
export function resolveTable(index: RelationIndex, name: string | null): string | null {
  if (!name || name in index.rowEstimates) return name;
  if (index.schema && name.startsWith(`${index.schema}.`)) return name.slice(index.schema.length + 1);
  if (!name.includes('.')) {
    if (`public.${name}` in index.rowEstimates) return `public.${name}`;
    const matches = Object.keys(index.rowEstimates).filter((t) => t.endsWith(`.${name}`));
    if (matches.length === 1) return matches[0];
  }
  return name;
}

const rowsOf = (index: RelationIndex, table: string): number | null => index.rowEstimates[table] ?? null;

const isGeneric = (index: RelationIndex, column: string): boolean => (index.tablesByKey.get(column)?.length ?? 0) > GENERIC_KEY_LIMIT;

function declaredLink(index: RelationIndex, fk: DbForeignKey, direction: 'to-parent' | 'to-child'): RecordLink {
  const [there, here] = direction === 'to-parent' ? [fk.refColumns, fk.columns] : [fk.columns, fk.refColumns];
  const table = direction === 'to-parent' ? fk.refTable : fk.table;
  return { table, match: there.map((column, i) => ({ column, from: here[i] })), origin: 'declared', rows: rowsOf(index, table) };
}

/** Quanto a tabela parece ser "a dona" da coluna: chaves que já apontam para ela pesam mais do que o tamanho. */
function ownerScore(index: RelationIndex, table: string, votes: number): number {
  const rows = rowsOf(index, table);
  return votes * 3 + (index.fksTo.get(table)?.length ?? 0) + (rows === 0 ? -5 : Math.log10((rows ?? 0) + 1));
}

/** Registros para os quais esta coluna aponta, do mais provável para o menos. `table` nula: resultado de JOIN ou cálculo. */
export function parentLinks(index: RelationIndex, table: string | null, column: string): RecordLink[] {
  const declared = (table ? index.fksFrom.get(table) ?? [] : []).filter((fk) => fk.columns.includes(column)).map((fk) => declaredLink(index, fk, 'to-parent'));
  // A chave da própria tabela não aponta para outra: quem tem o mesmo nome é que aponta para ela
  if ((table && index.ownKey.get(table) === column) || isGeneric(index, column)) return declared;

  const candidates = new Map<string, { table: string; column: string; votes: number }>();
  for (const t of index.tablesByKey.get(column) ?? []) candidates.set(t, { table: t, column, votes: 0 });
  for (const t of index.taught.get(column)?.values() ?? []) candidates.set(t.table, t);
  const known = new Set([table, ...declared.map((l) => l.table)]);
  const guessed = [...candidates.values()]
    .filter((c) => !known.has(c.table))
    .map((c) => ({ ...c, score: ownerScore(index, c.table, c.votes) }))
    .sort((a, b) => b.score - a.score || a.table.length - b.table.length || a.table.localeCompare(b.table))
    .map((c): RecordLink => ({ table: c.table, match: [{ column: c.column, from: column }], origin: 'guessed', rows: rowsOf(index, c.table) }));
  // Dedução que leva a uma tabela vazia só serve quando não há outra
  const useful = guessed.filter((l) => l.rows !== 0);
  return [...declared, ...(useful.length > 0 || declared.length > 0 ? useful : guessed.slice(0, 1))];
}

/** Vale a pena perguntar quem usa este valor? Só em coluna que é chave de alguma tabela. */
export function isKeyColumn(index: RelationIndex, table: string | null, column: string): boolean {
  if (table && (index.fksTo.get(table) ?? []).some((fk) => fk.refColumns.includes(column))) return true;
  return index.tablesByKey.has(column) || index.taught.has(column);
}

/** Procurar pelo nome só ajuda quando ele identifica alguma coisa. */
export const canSearchByName = (index: RelationIndex, column: string): boolean => !isGeneric(index, column);

/** Tabelas que podem ter registros com este valor: as chaves declaradas e as que têm coluna de mesmo nome. */
export function usageLinks(index: RelationIndex, table: string | null, column: string, sameName: string[]): RecordLink[] {
  const declared = (table ? index.fksTo.get(table) ?? [] : []).filter((fk) => fk.refColumns.includes(column)).map((fk) => declaredLink(index, fk, 'to-child'));
  const known = new Set([table, ...declared.map((l) => l.table)]);
  const byName = sameName
    // Fora das estatísticas está o que não é tabela (views): repetiria os mesmos registros
    .filter((t) => !known.has(t) && t in index.rowEstimates)
    .map((t): RecordLink => ({ table: t, match: [{ column, from: column }], origin: 'guessed', rows: rowsOf(index, t) }));
  const bySize = (a: RecordLink, b: RecordLink) => (b.rows ?? 0) - (a.rows ?? 0) || a.table.localeCompare(b.table);
  return [...declared.sort(bySize), ...byName.sort(bySize)];
}

/** Tamanho de uma tabela, segundo as estatísticas do banco. */
export const sizeLabel = (rows: number | null): string => {
  if (rows === null) return 'tamanho desconhecido';
  return rows === 0 ? 'vazia' : `${rows.toLocaleString('pt-BR')} ${rows === 1 ? 'linha' : 'linhas'}`;
};

type Row = Record<string, unknown>;

const hasValue = (value: unknown): boolean => value !== null && value !== undefined && value !== '' && typeof value !== 'object' && !isBinaryPlaceholder(value);

export const canFollow = (link: RecordLink, row: Row): boolean => link.match.every((m) => hasValue(row[m.from]));

/** Consulta que abre o registro do outro lado da ligação. */
export function linkSql(link: RecordLink, row: Row, types: Record<string, string | undefined>, ctx: LiteralContext): string {
  const where = link.match.map((m): ColumnExpression => [m.column, toSqlLiteral(row[m.from], types[m.from], ctx)]);
  return buildLookupSql(link.table, where, ctx.dialect);
}
