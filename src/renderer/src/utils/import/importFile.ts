import { csvSheet, decodeText, detectDelimiter, type CsvDelimiter } from './csvFile';
import { MAX_IMPORT_BYTES, type Sheet } from './sheet';
import { openXlsx, type XlsxFile } from './xlsxFile';

export type ImportFile = { name: string } & ({ kind: 'csv'; text: string; delimiter: CsvDelimiter } | { kind: 'xlsx'; xlsx: XlsxFile });

const startsWith = (bytes: Uint8Array, ...head: number[]): boolean => head.every((b, i) => bytes[i] === b);

/** Reconhece pelo conteúdo, não pela extensão: um `.csv` renomeado ou um `.xls` que é `.xlsx` abrem do mesmo jeito. */
export async function openImportFile(name: string, bytes: Uint8Array): Promise<ImportFile> {
  if (bytes.length === 0) throw new Error('O arquivo está vazio.');
  if (bytes.length > MAX_IMPORT_BYTES) throw new Error(`O arquivo tem mais de ${MAX_IMPORT_BYTES / 1024 / 1024} MB. Divida em partes ou use o SQL*Loader.`);
  if (startsWith(bytes, 0xd0, 0xcf, 0x11, 0xe0)) throw new Error('É um .xls antigo ou uma planilha com senha. Abra no Excel e salve como .xlsx, sem senha.');
  if (startsWith(bytes, 0x50, 0x4b, 0x03, 0x04)) {
    const xlsx = await openXlsx(bytes);
    return { name, kind: 'xlsx', xlsx };
  }
  // Texto não tem byte zero, a não ser em UTF-16, que começa com uma marca
  if (!startsWith(bytes, 0xff, 0xfe) && bytes.subarray(0, 8192).includes(0)) throw new Error('O arquivo não é CSV nem .xlsx.');
  const text = decodeText(bytes);
  return { name, kind: 'csv', text, delimiter: detectDelimiter(text) };
}

export const readImportSheet = (file: ImportFile, sheetIndex: number): Promise<Sheet> =>
  file.kind === 'xlsx' ? file.xlsx.readSheet(sheetIndex) : Promise.resolve(csvSheet(file.text, file.delimiter, file.name));
