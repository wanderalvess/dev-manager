import type { DbStructurePart, DbStructureResult } from '../../../shared/databaseStructureTypes';

export type StructureKind = 'different' | 'onlySource' | 'onlyTarget';

export interface StructureRow {
  table: string;
  kind: StructureKind;
  parts: DbStructurePart[];
}

export const PART_LABEL: Record<DbStructurePart, string> = { columns: 'colunas', defaults: 'valor padrão', primaryKey: 'chave primária', indexes: 'índices' };

/** Tabelas que mudam, em ordem alfabética, seja qual for o motivo. */
export function structureRows(result: DbStructureResult): StructureRow[] {
  return [
    ...result.different.map((d) => ({ table: d.table, kind: 'different' as const, parts: d.parts })),
    ...result.onlySource.map((table) => ({ table, kind: 'onlySource' as const, parts: [] })),
    ...result.onlyTarget.map((table) => ({ table, kind: 'onlyTarget' as const, parts: [] }))
  ].sort((a, b) => a.table.localeCompare(b.table));
}

export function filterStructureRows(rows: StructureRow[], kinds: ReadonlySet<StructureKind>, search: string): StructureRow[] {
  const text = search.trim().toLowerCase();
  return rows.filter((r) => (kinds.size === 0 || kinds.has(r.kind)) && (!text || r.table.toLowerCase().includes(text)));
}

/** O banco respondeu que a tabela não existe. Queda de conexão ("o host não existe") não entra: viraria "só na origem". */
export function isMissingTableError(error: string | undefined): boolean {
  return /Tabela ou view "[^"]+" não encontrada|(?:relation|relação|schema|esquema) "[^"]+" (?:does not exist|não existe)/i.test(error ?? '');
}

export function describeRow(row: StructureRow): string {
  if (row.kind === 'onlySource') return 'só na origem';
  if (row.kind === 'onlyTarget') return 'só no destino';
  return row.parts.map((p) => PART_LABEL[p]).join(', ');
}
