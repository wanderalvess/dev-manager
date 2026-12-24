import type { DbCompareChange, DbCompareResult } from '../../../shared/databaseCompareTypes';
import { isIsoUtc, isoToLocalText } from '../../../shared/sqlLiteral';
import { buildCsvContent } from './databaseExportUtils';
import { NULL_SIGIL } from './databaseMutationUtils';

type Row = Record<string, unknown>;

export type CompareKind = 'different' | 'onlySource' | 'onlyTarget';

/** Uma linha da lista de diferenças. */
export interface CompareEntry {
  id: string;
  kind: CompareKind;
  key: unknown[];
  /** Vazio quando a linha só existe num lado. */
  changes: DbCompareChange[];
  /** Linha da origem que falta no destino. */
  row?: Row;
}

export interface CompareView {
  entries: CompareEntry[];
  counts: Record<CompareKind | 'equal', number>;
  /** Colunas que mudaram em alguma linha, as mais frequentes primeiro. As ignoradas continuam aqui, para poder voltar atrás. */
  changedColumns: Array<{ column: string; rows: number; ignored: boolean }>;
}

const entryId = (kind: CompareKind, key: unknown[]): string => `${kind}:${JSON.stringify(key)}`;

/** Aplica as colunas ignoradas: linha que só mudava nelas passa a contar como igual. */
export function buildCompareView(result: DbCompareResult, ignored: ReadonlySet<string>): CompareView {
  const rowsByColumn = new Map<string, number>();
  for (const { changes } of result.different) for (const { column } of changes) rowsByColumn.set(column, (rowsByColumn.get(column) ?? 0) + 1);

  const different = result.different
    .map(({ key, changes }): CompareEntry => ({ id: entryId('different', key), kind: 'different', key, changes: changes.filter((c) => !ignored.has(c.column)) }))
    .filter((e) => e.changes.length > 0);
  const oneSided = (kind: 'onlySource' | 'onlyTarget') =>
    result[kind].map((row): CompareEntry => {
      const key = result.matchColumns.map((c) => row[c] ?? null);
      return { id: entryId(kind, key), kind, key, changes: [], row: kind === 'onlySource' ? row : undefined };
    });

  return {
    entries: [...different, ...oneSided('onlySource'), ...oneSided('onlyTarget')],
    counts: {
      different: different.length,
      onlySource: result.onlySource.length,
      onlyTarget: result.onlyTarget.length,
      equal: result.equal + result.different.length - different.length
    },
    changedColumns: [...rowsByColumn]
      .map(([column, rows]) => ({ column, rows, ignored: ignored.has(column) }))
      .sort((a, b) => b.rows - a.rows || a.column.localeCompare(b.column))
  };
}

/** Valor como a pessoa lê: data na hora local, nulo marcado e texto vazio visível. */
export function compareText(value: unknown, convertIsoDates: boolean): string {
  if (value === null || value === undefined) return NULL_SIGIL;
  if (value === '') return '(vazio)';
  if (convertIsoDates && isIsoUtc(value)) return isoToLocalText(value);
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

/** Procura na chave, no nome da coluna e nos valores. */
export function filterEntries(entries: CompareEntry[], kinds: ReadonlySet<CompareKind>, search: string, convertIsoDates: boolean): CompareEntry[] {
  const term = search.trim().toUpperCase();
  const has = (value: unknown) => compareText(value, convertIsoDates).toUpperCase().includes(term);
  return entries.filter(
    (e) =>
      (kinds.size === 0 || kinds.has(e.kind)) &&
      (!term || e.key.some(has) || e.changes.some((c) => c.column.toUpperCase().includes(term) || has(c.source) || has(c.target)))
  );
}

const SITUATION: Record<CompareKind, string> = { different: 'Diferente', onlySource: 'Só na origem', onlyTarget: 'Só no destino' };

/** CSV para o Excel em português: uma linha por coluna que mudou. */
export function buildCompareCsv(entries: CompareEntry[], matchColumns: string[], convertIsoDates: boolean): string {
  const text = (value: unknown) => (value === null || value === undefined ? '' : compareText(value, convertIsoDates));
  // Nomes próprios para as colunas fixas: a tabela pode ter uma coluna chamada ORIGEM
  const headers = ['Situação', ...matchColumns.map((c) => `Chave ${c}`), 'Coluna', 'Valor na origem', 'Valor no destino'];
  const line = (entry: CompareEntry, change?: DbCompareChange) => {
    const values = [SITUATION[entry.kind], ...entry.key.map(text), change?.column ?? '', text(change?.source), text(change?.target)];
    return Object.fromEntries(headers.map((h, i) => [h, values[i]]));
  };
  const rows = entries.flatMap((e) => (e.changes.length > 0 ? e.changes.map((c) => line(e, c)) : [line(e)]));
  return buildCsvContent(headers, rows, { delimiter: ';', bom: true });
}
