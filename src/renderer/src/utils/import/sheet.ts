/** Célula lida: número só quando o arquivo guarda número (Excel). Data do Excel já vem como `AAAA-MM-DD HH:MM:SS`. */
export type Cell = string | number | null;

export interface SheetRow {
  /** Linha no arquivo, a partir de 1, como a pessoa vê ao abrir. */
  line: number;
  cells: Cell[];
}

export interface Sheet {
  name: string;
  rows: SheetRow[];
}

export const MAX_IMPORT_BYTES = 20 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 50_000;
/** Cabeçalho, o limite e uma linha a mais, que basta para saber que passou. */
export const MAX_READ_ROWS = MAX_IMPORT_ROWS + 2;

export const isEmptyCell = (cell: Cell | undefined): boolean => cell === null || cell === undefined || cell === '';

export interface SheetTable {
  headers: string[];
  rows: SheetRow[];
}

/** Separa o cabeçalho dos dados. Coluna sem nome vira "Coluna 3", para ainda dar para usar. */
export function sheetTable(sheet: Sheet, firstRowIsHeader: boolean): SheetTable {
  const width = sheet.rows.reduce((max, r) => Math.max(max, r.cells.length), 0);
  const first = firstRowIsHeader ? sheet.rows[0]?.cells ?? [] : [];
  const headers = Array.from({ length: width }, (_, i) => String(first[i] ?? '').trim() || `Coluna ${i + 1}`);
  return { headers, rows: firstRowIsHeader ? sheet.rows.slice(1) : sheet.rows };
}
