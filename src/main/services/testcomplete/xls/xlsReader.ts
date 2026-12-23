import { CorruptFileError, isCompoundFile, readCompoundStream } from './compoundFile';
import { formatExcelDate, formatExcelError, isDateFormat } from './xlsFormat';
import { XlsStringReader } from './xlsStrings';

// Planilha .xls do Excel 97 a 2003 (BIFF8). Especificação: [MS-XLS]. Lê só os valores das células: fórmula, macro,
// imagem e formatação ficam de fora, e nada do arquivo é executado.

const RECORD = {
  formula: 0x06, eof: 0x0a, date1904: 0x22, password: 0x2f, continue: 0x3c, boundSheet: 0x85, multipleRk: 0xbd, richLabel: 0xd6,
  format: 0xe0, sharedStrings: 0xfc, labelShared: 0xfd, number: 0x203, label: 0x204, boolOrError: 0x205, string: 0x207, rk: 0x27e,
  numberFormat: 0x41e, bof: 0x809
};
const BIFF8 = 0x600;
const WORKSHEET = 0;
/** Limite do próprio formato. Além dele a posição só pode ser de arquivo corrompido. */
const MAX_COLUMNS = 256;

/** Problema que a pessoa consegue entender e resolver. */
export class XlsError extends Error {}

interface XlsRecord {
  type: number;
  data: Buffer;
  /** Partes que continuam em registros seguintes. */
  parts: Buffer[];
}

function* readRecords(stream: Buffer, start: number): Generator<XlsRecord> {
  let at = start;
  let current: XlsRecord | null = null;
  while (at + 4 <= stream.length) {
    const type = stream.readUInt16LE(at);
    const end = at + 4 + stream.readUInt16LE(at + 2);
    if (end > stream.length) throw new CorruptFileError('registro incompleto');
    const data = stream.subarray(at + 4, end);
    at = end;
    if (type === RECORD.continue) {
      current?.parts.push(data);
      continue;
    }
    if (current) yield current;
    current = { type, data, parts: [data] };
  }
  if (current) yield current;
}

/** Número compactado em 30 bits, inteiro ou não, às vezes dividido por 100. */
function decodeRk(rk: number): number {
  let value: number;
  if (rk & 2) value = rk >> 2;
  else {
    const bytes = Buffer.alloc(8);
    bytes.writeInt32LE(rk & ~3, 4);
    value = bytes.readDoubleLE(0);
  }
  return rk & 1 ? value / 100 : value;
}

export class XlsWorkbook {
  private readonly sheets = new Map<string, number>();
  private readonly customFormats = new Map<number, string>();
  private readonly cellFormats: number[] = [];
  private strings: string[] = [];
  private from1904 = false;

  constructor(private readonly stream: Buffer) {
    for (const { type, data, parts } of readRecords(stream, 0)) {
      if (type === RECORD.eof) break;
      if (type === RECORD.bof && data.readUInt16LE(0) !== BIFF8) throw new XlsError('formato do Excel anterior ao 97');
      if (type === RECORD.password) throw new XlsError('protegida por senha');
      if (type === RECORD.date1904) this.from1904 = data.readUInt16LE(0) === 1;
      else if (type === RECORD.numberFormat) this.customFormats.set(data.readUInt16LE(0), new XlsStringReader([data.subarray(2)]).readString(2));
      else if (type === RECORD.format) this.cellFormats.push(data.readUInt16LE(2));
      else if (type === RECORD.boundSheet && data[5] === WORKSHEET) {
        this.sheets.set(new XlsStringReader([data.subarray(6)]).readString(1), data.readUInt32LE(0));
      } else if (type === RECORD.sharedStrings) this.strings = this.readSharedStrings(data, parts);
    }
  }

  get sheetNames(): string[] {
    return [...this.sheets.keys()];
  }

  /** Células da aba como texto, linha a linha; linha sem nada vem sem colunas. null quando a aba não existe. */
  readSheet(name: string): string[][] | null {
    const known = this.sheetNames.find((n) => n === name) ?? this.sheetNames.find((n) => n.toLowerCase() === name.toLowerCase());
    if (known === undefined) return null;
    const rows: string[][] = [];
    const set = (row: number, column: number, value: string) => {
      if (column >= MAX_COLUMNS) throw new CorruptFileError('coluna fora do limite');
      (rows[row] ??= [])[column] = value;
    };
    let depth = 0;
    let formula: [number, number] | null = null;
    for (const { type, data, parts } of readRecords(this.stream, this.sheets.get(known)!)) {
      // Um gráfico dentro da aba tem começo e fim próprios.
      if (type === RECORD.bof) depth++;
      else if (type === RECORD.eof && --depth <= 0) break;
      if (depth !== 1) continue;
      if (type === RECORD.string && formula) set(...formula, new XlsStringReader(parts).readString(2));
      else if (type === RECORD.formula) formula = this.readFormula(data, set);
      else this.readCell(type, data, parts, set);
    }
    const width = rows.reduce((max, row) => Math.max(max, row?.length ?? 0), 0);
    return Array.from(rows, (row) => (row ? Array.from({ length: width }, (_, column) => row[column] ?? '') : []));
  }

  private readCell(type: number, data: Buffer, parts: Buffer[], set: (row: number, column: number, value: string) => void): void {
    const position = (): [number, number] => [data.readUInt16LE(0), data.readUInt16LE(2)];
    switch (type) {
      case RECORD.labelShared:
        return set(...position(), this.strings[data.readUInt32LE(6)] ?? '');
      case RECORD.label:
      case RECORD.richLabel:
        return set(...position(), new XlsStringReader([data.subarray(6), ...parts.slice(1)]).readString(2));
      case RECORD.number:
        return set(...position(), this.formatNumber(data.readDoubleLE(6), data.readUInt16LE(4)));
      case RECORD.rk:
        return set(...position(), this.formatNumber(decodeRk(data.readInt32LE(6)), data.readUInt16LE(4)));
      case RECORD.multipleRk: {
        const [row, first] = position();
        for (let at = 4, column = first; at + 6 <= data.length - 2; at += 6, column++) {
          set(row, column, this.formatNumber(decodeRk(data.readInt32LE(at + 2)), data.readUInt16LE(at)));
        }
        return;
      }
      case RECORD.boolOrError:
        return set(...position(), data[7] === 1 ? formatExcelError(data[6]) : this.formatBoolean(data[6]));
      default:
    }
  }

  /** Devolve a posição quando o resultado é um texto, que vem no registro seguinte. */
  private readFormula(data: Buffer, set: (row: number, column: number, value: string) => void): [number, number] | null {
    const position: [number, number] = [data.readUInt16LE(0), data.readUInt16LE(2)];
    if (data.readUInt16LE(12) !== 0xffff) {
      set(...position, this.formatNumber(data.readDoubleLE(6), data.readUInt16LE(4)));
      return null;
    }
    const kind = data[6];
    if (kind === 0) return position;
    if (kind === 1) set(...position, this.formatBoolean(data[8]));
    else if (kind === 2) set(...position, formatExcelError(data[8]));
    return null;
  }

  private readSharedStrings(data: Buffer, parts: Buffer[]): string[] {
    const reader = new XlsStringReader([data.subarray(8), ...parts.slice(1)]);
    // Cada texto ocupa pelo menos três bytes: um total absurdo é sinal de arquivo corrompido.
    const total = data.readUInt32LE(4);
    if (total * 3 > this.stream.length) throw new CorruptFileError('total de textos');
    return Array.from({ length: total }, () => reader.readString(2));
  }

  private formatBoolean = (value: number): string => (value ? 'True' : 'False');

  private formatNumber(value: number, cellFormat: number): string {
    const format = this.cellFormats[cellFormat] ?? 0;
    if (value >= 0 && isDateFormat(format, this.customFormats.get(format))) return formatExcelDate(value, this.from1904);
    return String(value).replace('.', ',');
  }
}

export function openXls(file: Buffer): XlsWorkbook {
  if (file.subarray(0, 2).toString('latin1') === 'PK') throw new XlsError('está no formato .xlsx, e o projeto usa .xls');
  if (!isCompoundFile(file)) throw new XlsError('não é uma planilha do Excel');
  try {
    const stream = readCompoundStream(file, 'Workbook');
    if (stream) return new XlsWorkbook(stream);
    throw readCompoundStream(file, 'Book') ? new XlsError('formato do Excel anterior ao 97') : new CorruptFileError('sem planilha');
  } catch (error) {
    if (error instanceof XlsError) throw error;
    throw new XlsError('arquivo corrompido', { cause: error });
  }
}
