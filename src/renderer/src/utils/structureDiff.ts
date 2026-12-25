import { normalizeColumnDefault } from '../../../shared/columnDefault';
import type { SqlDialect } from '../../../shared/sqlStatementUtils';
import type { TableColumnDetail, TableDetails, TableIndexDetail } from '../../../shared/types';

export type StructureItemKind = 'column' | 'primaryKey' | 'index';

/** Uma linha da comparação de uma tabela: o mesmo item nos dois lados. Vazio quando só um lado tem. */
export interface StructureItem<T = unknown> {
  kind: StructureItemKind;
  name: string;
  source?: T;
  target?: T;
  sourceText: string | null;
  targetText: string | null;
}

export interface TableStructureDiff {
  columns: StructureItem<TableColumnDetail>[];
  primaryKey: StructureItem<string[]> | null;
  indexes: StructureItem<TableIndexDetail>[];
}

/** Índice por função no Oracle: a coluna vem com um nome interno, diferente em cada banco. */
export const isExpressionColumn = (column: string): boolean => /^SYS_NC\d+\$/.test(column);

export const defaultOf = (c: TableColumnDetail): string | undefined => normalizeColumnDefault(c.defaultValue);

export function describeColumn(c: TableColumnDetail): string {
  const value = defaultOf(c);
  if (c.virtual) return `${c.type} calculada: ${value ?? ''}`;
  return `${c.type}${value === undefined ? '' : ` DEFAULT ${value}`}${c.nullable ? '' : ' NOT NULL'}`;
}

export function primaryKeyOf(details: TableDetails): string[] {
  return details.constraints.find((c) => c.kind === 'PRIMARY KEY')?.columns ?? details.columns.filter((c) => c.isPrimaryKey).map((c) => c.name);
}

/** Parte da definição do PostgreSQL que não depende do nome do índice nem do schema. */
const pgBody = (index: TableIndexDetail): string =>
  index.definition?.slice(Math.max(0, index.definition.indexOf(' USING '))).trim().replace(/^USING btree /, '') ?? index.columns.join(', ');

export function describeIndex(index: TableIndexDetail, dialect: SqlDialect): string {
  const unique = index.unique ? 'UNIQUE ' : '';
  if (dialect === 'postgres') return `${unique}${pgBody(index)}`;
  const type = index.type && !/^(NORMAL|BTREE|FUNCTION-BASED NORMAL)$/i.test(index.type) ? `${index.type} ` : '';
  return `${unique}${type}(${index.columns.map((c) => c.replace(/^SYS_NC\d+\$/, 'expressão')).join(', ')})`;
}

function diffIndexes(source: TableDetails, target: TableDetails, dialect: SqlDialect, isKeyEqual: boolean): StructureItem<TableIndexDetail>[] {
  // O índice da chave primária acompanha a chave: não vira uma segunda diferença
  const listOf = (details: TableDetails) => {
    const key = primaryKeyOf(details).join();
    return details.indexes.filter((i) => !i.primary && (isKeyEqual || !(i.unique && i.columns.join() === key)));
  };
  const text = (i: TableIndexDetail) => describeIndex(i, dialect);
  const left = listOf(source);
  const right = listOf(target);
  // Casa pela definição: o mesmo índice pode ter nome diferente em cada banco
  for (let i = left.length - 1; i >= 0; i--) {
    const same = right.findIndex((r) => text(r) === text(left[i]));
    if (same < 0) continue;
    right.splice(same, 1);
    left.splice(i, 1);
  }
  const items: StructureItem<TableIndexDetail>[] = left.map((index) => {
    const at = right.findIndex((r) => r.name === index.name);
    const other = at < 0 ? undefined : right.splice(at, 1)[0];
    return { kind: 'index', name: index.name, source: index, target: other, sourceText: text(index), targetText: other ? text(other) : null };
  });
  return [...items, ...right.map((index) => ({ kind: 'index' as const, name: index.name, target: index, sourceText: null, targetText: text(index) }))];
}

/** O que muda numa tabela entre os dois bancos. Ordem de coluna, comentário e nome de índice não contam. */
export function diffStructure(source: TableDetails, target: TableDetails, dialect: SqlDialect): TableStructureDiff {
  const right = new Map(target.columns.map((c) => [c.name, c]));
  const names = new Set(source.columns.map((c) => c.name));
  const pair = (name: string, a?: TableColumnDetail, b?: TableColumnDetail): StructureItem<TableColumnDetail> => ({
    kind: 'column', name, source: a, target: b, sourceText: a ? describeColumn(a) : null, targetText: b ? describeColumn(b) : null
  });
  const columns = [
    ...source.columns.map((c) => pair(c.name, c, right.get(c.name))),
    ...target.columns.filter((c) => !names.has(c.name)).map((c) => pair(c.name, undefined, c))
  ].filter((item) => item.sourceText !== item.targetText);

  const keyA = primaryKeyOf(source);
  const keyB = primaryKeyOf(target);
  const keyText = (key: string[]) => (key.length > 0 ? `(${key.join(', ')})` : null);
  const isKeyEqual = keyA.join() === keyB.join();
  return {
    columns,
    primaryKey: isKeyEqual
      ? null
      : { kind: 'primaryKey', name: 'Chave primária', source: keyA.length ? keyA : undefined, target: keyB.length ? keyB : undefined, sourceText: keyText(keyA), targetText: keyText(keyB) },
    indexes: diffIndexes(source, target, dialect, isKeyEqual)
  };
}

export const structureItems = (diff: TableStructureDiff): StructureItem[] => [...diff.columns, ...(diff.primaryKey ? [diff.primaryKey] : []), ...diff.indexes];
