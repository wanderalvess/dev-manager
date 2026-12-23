// Arquivo composto da Microsoft (OLE2), o recipiente do .xls. Especificação: [MS-CFB].

const SIGNATURE = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
const LAST_REGULAR_SECTOR = 0xfffffffa;
const HEADER_FAT_ENTRIES = 109;
const ENTRY_BYTES = 128;
const STREAM = 2;
const NO_ENTRY = 0xffffffff;

export class CorruptFileError extends Error {}

export const isCompoundFile = (file: Buffer): boolean => file.subarray(0, 8).equals(SIGNATURE);

interface DirectoryEntry {
  name: string;
  type: number;
  left: number;
  right: number;
  child: number;
  start: number;
  size: number;
}

/** Junta os setores de uma corrente. Corrente em círculo, comum em arquivo corrompido, é recusada. */
function readChain(source: Buffer, table: readonly number[], start: number, sectorSize: number, firstAt: number): Buffer {
  const parts: Buffer[] = [];
  for (let sector = start; sector < LAST_REGULAR_SECTOR; sector = table[sector]) {
    const at = firstAt + sector * sectorSize;
    if (sector >= table.length || at >= source.length || parts.length > table.length) throw new CorruptFileError('corrente de setores');
    parts.push(source.subarray(at, at + sectorSize));
  }
  return Buffer.concat(parts);
}

const toNumbers = (bytes: Buffer): number[] => Array.from({ length: bytes.length >> 2 }, (_, i) => bytes.readUInt32LE(i * 4));

/** Tabela que diz qual setor vem depois de cada um. */
function readSectorTable(file: Buffer, sectorSize: number): number[] {
  const sectorAt = (sector: number): Buffer => {
    const at = (sector + 1) * sectorSize;
    if (at + sectorSize > file.length) throw new CorruptFileError('setor fora do arquivo');
    return file.subarray(at, at + sectorSize);
  };
  const locations = toNumbers(file.subarray(76, 76 + HEADER_FAT_ENTRIES * 4));
  const maxSectors = Math.ceil(file.length / sectorSize);
  let next = file.readUInt32LE(68);
  for (let i = 0; next < LAST_REGULAR_SECTOR; i++) {
    if (i > maxSectors) throw new CorruptFileError('tabela em círculo');
    const numbers = toNumbers(sectorAt(next));
    next = numbers.pop() ?? NO_ENTRY;
    locations.push(...numbers);
  }
  return locations.filter((sector) => sector < LAST_REGULAR_SECTOR).flatMap((sector) => toNumbers(sectorAt(sector)));
}

function readDirectory(bytes: Buffer): DirectoryEntry[] {
  return Array.from({ length: Math.floor(bytes.length / ENTRY_BYTES) }, (_, i) => {
    const entry = bytes.subarray(i * ENTRY_BYTES, (i + 1) * ENTRY_BYTES);
    const nameBytes = Math.min(Math.max(entry.readUInt16LE(64) - 2, 0), 62);
    return {
      name: entry.toString('utf16le', 0, nameBytes),
      type: entry[66],
      left: entry.readUInt32LE(68),
      right: entry.readUInt32LE(72),
      child: entry.readUInt32LE(76),
      start: entry.readUInt32LE(116),
      size: entry.readUInt32LE(120)
    };
  });
}

/** Só a raiz: uma planilha colada dentro de outra tem uma parte com o mesmo nome, em outro nível. */
function findInRoot(entries: readonly DirectoryEntry[], name: string): DirectoryEntry | null {
  const pending = [entries[0]?.child ?? NO_ENTRY];
  const seen = new Set<number>();
  while (pending.length > 0) {
    const at = pending.pop()!;
    const entry = entries[at];
    if (!entry || seen.has(at)) continue;
    seen.add(at);
    if (entry.type === STREAM && entry.name.toLowerCase() === name.toLowerCase()) return entry;
    pending.push(entry.left, entry.right);
  }
  return null;
}

/** Conteúdo de uma parte do arquivo; null quando ela não existe. */
export function readCompoundStream(file: Buffer, name: string): Buffer | null {
  if (!isCompoundFile(file) || file.length < 512) throw new CorruptFileError('cabeçalho');
  const sectorShift = file.readUInt16LE(30);
  const miniShift = file.readUInt16LE(32);
  if (![9, 12].includes(sectorShift) || miniShift >= sectorShift) throw new CorruptFileError('tamanho de setor');
  const sectorSize = 1 << sectorShift;
  const table = readSectorTable(file, sectorSize);
  const read = (start: number) => readChain(file, table, start, sectorSize, sectorSize);
  const entries = readDirectory(read(file.readUInt32LE(48)));
  const entry = findInRoot(entries, name);
  if (!entry) return null;
  if (entry.size >= file.readUInt32LE(56)) return read(entry.start).subarray(0, entry.size);
  const miniTable = toNumbers(read(file.readUInt32LE(60)));
  return readChain(read(entries[0].start), miniTable, entry.start, 1 << miniShift, 0).subarray(0, entry.size);
}
