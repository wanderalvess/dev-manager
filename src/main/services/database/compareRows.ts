import type { DbCompareDiff, DbCompareSideName } from '../../../shared/databaseCompareTypes';
import { columnFamily, type ColumnFamily } from '../../../shared/sqlLiteral';

type Row = Record<string, unknown>;

/** `010.500` e `10.5` são o mesmo número: a escala da coluna pode mudar de uma versão do banco para outra. */
export function canonicalNumber(text: string): string {
  const m = /^(-?)0*(\d*?)(?:\.(\d*?)0*)?$/.exec(text);
  if (!m || !/\d/.test(text)) return text;
  const [, sign, integer, fraction] = m;
  if (!integer && !fraction) return '0';
  return `${sign}${integer || '0'}${fraction ? `.${fraction}` : ''}`;
}

/** Valor em texto, para comparar o que os dois lados devolveram; null continua diferente de texto vazio. */
export function comparableText(value: unknown, family: ColumnFamily): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'object') return JSON.stringify(value);
  const text = String(value);
  return family === 'number' ? canonicalNumber(text.trim()) : text;
}

export interface CompareRowsInput {
  source: Row[];
  target: Row[];
  /** Colunas que dizem qual linha corresponde a qual. */
  matchColumns: string[];
  /** Colunas a comparar, com o tipo. */
  columns: Array<{ name: string; type?: string }>;
}

export interface CompareRowsResult {
  duplicate?: { side: DbCompareSideName; keys: number; example: Array<string | null> };
  equal: number;
  different: DbCompareDiff[];
  onlySource: Row[];
  onlyTarget: Row[];
}

const NOTHING: CompareRowsResult = { equal: 0, different: [], onlySource: [], onlyTarget: [] };

/** Casa as linhas dos dois lados pela chave e separa o que mudou. Chave repetida não é comparada: casar no palpite inventaria diferença. */
export function compareRows({ source, target, matchColumns, columns }: CompareRowsInput): CompareRowsResult {
  const families = new Map(columns.map((c) => [c.name, columnFamily(c.type)]));
  const familyOf = (name: string): ColumnFamily => families.get(name) ?? 'text';
  const keyOf = (row: Row) => matchColumns.map((c) => comparableText(row[c], familyOf(c)));

  const index = (rows: Row[]) => {
    const byKey = new Map<string, Row>();
    const repeated = new Map<string, Array<string | null>>();
    for (const row of rows) {
      const parts = keyOf(row);
      const key = JSON.stringify(parts);
      if (byKey.has(key)) repeated.set(key, parts);
      else byKey.set(key, row);
    }
    return { byKey, repeated };
  };

  const a = index(source);
  const b = index(target);
  for (const [side, { repeated }] of [['source', a], ['target', b]] as const) {
    if (repeated.size > 0) return { ...NOTHING, duplicate: { side, keys: repeated.size, example: [...repeated.values()][0] } };
  }

  const compared = columns.filter((c) => !matchColumns.includes(c.name)).map(({ name }) => ({ name, family: familyOf(name) }));
  const result: CompareRowsResult = { equal: 0, different: [], onlySource: [], onlyTarget: [] };
  for (const [key, row] of a.byKey) {
    const other = b.byKey.get(key);
    if (!other) {
      result.onlySource.push(row);
      continue;
    }
    const changes = compared
      .filter(({ name, family }) => row[name] !== other[name] && comparableText(row[name], family) !== comparableText(other[name], family))
      .map(({ name }) => ({ column: name, source: row[name] ?? null, target: other[name] ?? null }));
    if (changes.length > 0) result.different.push({ key: matchColumns.map((c) => row[c] ?? null), changes });
    else result.equal++;
  }
  for (const [key, row] of b.byKey) if (!a.byKey.has(key)) result.onlyTarget.push(row);
  return result;
}
