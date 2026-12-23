/** Grava uma planilha .xls pequena, com dados inventados, para os testes do leitor. */

export type FakeCell =
  | string
  | number
  | boolean
  | null
  | { date: number; format?: string }
  | { formula: string | number | boolean }
  | { error: number };

export interface FakeSheet {
  name: string;
  rows: FakeCell[][];
}

export interface FakeXlsOptions {
  from1904?: boolean;
  password?: boolean;
  /** Tamanho máximo do bloco de textos, para forçar a divisão no meio de um deles. */
  maxRecord?: number;
}

const u16 = (...values: number[]): Buffer => Buffer.from(values.flatMap((v) => [v & 255, (v >> 8) & 255]));
const u32 = (...values: number[]): Buffer => Buffer.concat(values.map((v) => u16(v & 0xffff, Math.floor(v / 65536))));
const f64 = (value: number): Buffer => {
  const bytes = Buffer.alloc(8);
  bytes.writeDoubleLE(value);
  return bytes;
};
const record = (type: number, ...data: Buffer[]): Buffer => {
  const body = Buffer.concat(data);
  return Buffer.concat([u16(type, body.length), body]);
};
const isWide = (text: string): boolean => [...text].some((c) => c.charCodeAt(0) > 0xff);
const encode = (text: string): Buffer => Buffer.from(text, isWide(text) ? 'utf16le' : 'latin1');
const longText = (text: string): Buffer => Buffer.concat([u16(text.length), Buffer.from([isWide(text) ? 1 : 0]), encode(text)]);
const shortText = (text: string): Buffer => Buffer.concat([Buffer.from([text.length, isWide(text) ? 1 : 0]), encode(text)]);

/** Bloco de textos dividido como o Excel faz: a continuação no meio de um texto repete a marca de largura. */
function sharedStrings(texts: readonly string[], maxRecord: number): Buffer {
  const blocks: Buffer[][] = [[u32(texts.length, texts.length)]];
  let used = 8;
  const start = (first: Buffer[]) => {
    blocks.push(first);
    used = first.reduce((sum, b) => sum + b.length, 0);
  };
  for (const text of texts) {
    const wide = isWide(text);
    const size = wide ? 2 : 1;
    if (used + 3 + size > maxRecord) start([]);
    blocks[blocks.length - 1].push(u16(text.length), Buffer.from([wide ? 1 : 0]));
    used += 3;
    let rest = encode(text);
    while (rest.length > 0) {
      const count = Math.min(rest.length, Math.floor((maxRecord - used) / size) * size);
      if (count === 0) {
        start([Buffer.from([wide ? 1 : 0])]);
        continue;
      }
      blocks[blocks.length - 1].push(rest.subarray(0, count));
      used += count;
      rest = rest.subarray(count);
    }
  }
  return Buffer.concat(blocks.map((block, i) => record(i === 0 ? 0xfc : 0x3c, ...block)));
}

function cellRecords(cell: FakeCell, row: number, column: number, textIndex: (text: string) => number): Buffer {
  const at = (format = 0) => u16(row, column, format);
  if (cell === null || cell === '') return Buffer.alloc(0);
  if (typeof cell === 'string') return record(0xfd, at(), u32(textIndex(cell)));
  if (typeof cell === 'boolean') return record(0x205, at(), Buffer.from([cell ? 1 : 0, 0]));
  if (typeof cell === 'number') {
    // Inteiros pequenos usam o número compactado, como o Excel grava.
    return Number.isInteger(cell) && Math.abs(cell) < 1e6 ? record(0x27e, at(), u32((cell * 4 + 2) >>> 0)) : record(0x203, at(), f64(cell));
  }
  if ('date' in cell) return record(0x203, at(cell.format === undefined ? 1 : 2), f64(cell.date));
  if ('error' in cell) return record(0x205, at(), Buffer.from([cell.error, 1]));
  const { formula } = cell;
  const tail = Buffer.alloc(8);
  if (typeof formula === 'number') return record(0x06, at(), f64(formula), tail);
  const isText = typeof formula === 'string';
  const result = Buffer.from([isText ? 0 : 1, 0, isText ? 0 : Number(formula), 0, 0, 0, 0xff, 0xff]);
  return Buffer.concat([record(0x06, at(), result, tail), isText ? record(0x207, longText(formula)) : Buffer.alloc(0)]);
}

function workbookStream(sheets: readonly FakeSheet[], options: FakeXlsOptions): Buffer {
  const bof = (type: number) => record(0x809, u16(0x600, type, 0, 0), u32(0, 0));
  const eof = record(0x0a);
  const texts: string[] = [];
  const textIndex = (text: string): number => (texts.includes(text) ? texts.indexOf(text) : texts.push(text) - 1);
  const bodies = sheets.map(({ rows }) =>
    Buffer.concat([bof(0x10), ...rows.flatMap((row, r) => row.map((cell, c) => cellRecords(cell, r, c, textIndex))), eof])
  );
  const custom = sheets.flatMap((s) => s.rows.flat()).find((c): c is { date: number; format: string } => typeof c === 'object' && c !== null && 'format' in c);
  const xf = (format: number) => record(0xe0, u16(0, format), Buffer.alloc(16));
  const head = Buffer.concat([
    bof(5),
    options.password ? record(0x2f, u16(0, 0, 0)) : Buffer.alloc(0),
    record(0x22, u16(options.from1904 ? 1 : 0)),
    record(0x41e, u16(164), longText(custom?.format ?? 'dd/mm/yyyy')),
    xf(0), xf(14), xf(164)
  ]);
  const strings = sharedStrings(texts, options.maxRecord ?? 8224);
  const sheetRecord = (offset: number, name: string) => record(0x85, u32(offset), Buffer.from([0, 0]), shortText(name));
  const namesSize = sheets.reduce((sum, { name }) => sum + sheetRecord(0, name).length, 0);
  let offset = head.length + namesSize + strings.length + eof.length;
  const names = sheets.map(({ name }, i) => {
    const entry = sheetRecord(offset, name);
    offset += bodies[i].length;
    return entry;
  });
  return Buffer.concat([head, ...names, strings, eof, ...bodies]);
}

const SECTOR = 512;
const MINI = 64;
const END = 0xfffffffe;
const FREE = 0xffffffff;

const padTo = (bytes: Buffer, size: number): Buffer => Buffer.concat([bytes, Buffer.alloc((size - (bytes.length % size)) % size)]);
const chain = (first: number, count: number): number[] => Array.from({ length: count }, (_, i) => (i === count - 1 ? END : first + i + 1));

/** Recipiente do .xls. Conteúdo com menos de 4 KB vai para os setores pequenos, como manda o formato. */
function compoundFile(stream: Buffer, name: string): Buffer {
  const small = stream.length < 4096;
  const content = padTo(small ? padTo(stream, MINI) : stream, SECTOR);
  const contentSectors = content.length / SECTOR;
  const miniTable = small ? padTo(u32(...chain(0, Math.ceil(stream.length / MINI))), SECTOR) : Buffer.alloc(0);
  const miniSectors = miniTable.length / SECTOR;
  if (small) miniTable.fill(0xff, Math.ceil(stream.length / MINI) * 4);
  const entry = (label: string, type: number, child: number, start: number, size: number): Buffer => {
    const bytes = Buffer.alloc(128);
    bytes.write(label, 'utf16le');
    bytes.writeUInt16LE(label.length * 2 + 2, 64);
    bytes[66] = type;
    u32(FREE, FREE, child).copy(bytes, 68);
    u32(start, size).copy(bytes, 116);
    return bytes;
  };
  let fatSectors = 1;
  while (fatSectors * 128 < fatSectors + 1 + miniSectors + contentSectors) fatSectors++;
  const directoryAt = fatSectors;
  const miniAt = directoryAt + 1;
  const contentAt = miniAt + miniSectors;
  const table = [...Array<number>(fatSectors).fill(0xfffffffd), END, ...chain(miniAt, miniSectors), ...chain(contentAt, contentSectors)];
  while (table.length < fatSectors * 128) table.push(FREE);
  const directory = Buffer.concat([
    entry('Root Entry', 5, 1, small ? contentAt : END, small ? content.length : 0),
    entry(name, 2, FREE, small ? 0 : contentAt, stream.length),
    Buffer.alloc(256)
  ]);
  const header = Buffer.alloc(SECTOR, 0xff);
  Buffer.concat([
    Buffer.from('d0cf11e0a1b11ae1', 'hex'), Buffer.alloc(16), u16(0x3e, 3, 0xfffe, 9, 6, 0, 0, 0), u32(0, fatSectors, directoryAt, 0, 4096),
    u32(small ? miniAt : END, miniSectors, END, 0), u32(...Array.from({ length: fatSectors }, (_, i) => i))
  ]).copy(header);
  return Buffer.concat([header, u32(...table), directory, miniTable, content]);
}

export const fakeXls = (sheets: readonly FakeSheet[], options: FakeXlsOptions & { stream?: string } = {}): Buffer =>
  compoundFile(workbookStream(sheets, options), options.stream ?? 'Workbook');
