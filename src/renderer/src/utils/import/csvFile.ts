import { MAX_READ_ROWS, type Cell, type Sheet, type SheetRow } from './sheet';

export const CSV_DELIMITERS = [';', ',', '\t', '|'] as const;
export type CsvDelimiter = (typeof CSV_DELIMITERS)[number];

/** UTF-8 quando os bytes permitem; senão, o padrão antigo do Windows, que é como o Excel em português salva `.csv`. */
export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

/** `sep=;` na primeira linha é um aviso que o próprio Excel escreve e lê. */
const SEP_HINT = /^sep=(.)\r?\n/i;

/** Lê até `maxRows` registros. Aspas protegem separador, quebra de linha e aspas dobradas. */
export function parseCsv(text: string, delimiter: string, maxRows = Infinity): SheetRow[] {
  const hint = SEP_HINT.exec(text);
  let pos = hint ? hint[0].length : 0;
  let line = hint ? 2 : 1;
  let startLine = line;
  let field = '';
  let wasQuoted = false;
  let cells: Cell[] = [];
  const rows: SheetRow[] = [];

  const endField = () => {
    cells.push(field === '' && !wasQuoted ? null : field);
    field = '';
    wasQuoted = false;
  };
  const endRow = () => {
    endField();
    if (cells.some((c) => c !== null && c !== '')) rows.push({ line: startLine, cells });
    cells = [];
    startLine = line;
  };

  while (pos < text.length && rows.length < maxRows) {
    const ch = text[pos];
    if (ch === '"' && field === '' && !wasQuoted) {
      wasQuoted = true;
      for (pos++; pos < text.length; pos++) {
        if (text[pos] === '"') {
          if (text[pos + 1] !== '"') break;
          pos++;
        } else if (text[pos] === '\n') line++;
        field += text[pos];
      }
    } else if (ch === delimiter) endField();
    else if (ch === '\n') {
      line++;
      endRow();
    } else if (ch !== '\r' || text[pos + 1] !== '\n') field += ch;
    pos++;
  }
  if (rows.length < maxRows && (field !== '' || wasQuoted || cells.length > 0)) endRow();
  return rows;
}

const SAMPLE_ROWS = 20;

/** O separador que divide as primeiras linhas em mais colunas, de forma igual em todas. */
export function detectDelimiter(text: string): CsvDelimiter {
  const hint = SEP_HINT.exec(text)?.[1];
  const known = CSV_DELIMITERS.find((d) => d === hint);
  if (known) return known;
  let best: CsvDelimiter = ';';
  let bestScore = 1;
  for (const delimiter of CSV_DELIMITERS) {
    const widths = parseCsv(text, delimiter, SAMPLE_ROWS).map((r) => r.cells.length);
    const score = widths.length > 0 ? Math.min(...widths) : 0;
    if (score > bestScore) [best, bestScore] = [delimiter, score];
  }
  return best;
}

export const csvSheet = (text: string, delimiter: string, name: string): Sheet => ({ name, rows: parseCsv(text, delimiter, MAX_READ_ROWS) });
