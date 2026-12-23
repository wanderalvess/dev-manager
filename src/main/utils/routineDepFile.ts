import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

/** Onde o menu do WinThor descompacta a rotina ao abrir; o caminho é fixo no PCINF000. */
export const WINTHOR_SPOOL_DIR = 'C:\\WinThor\\Spool\\Executaveis';
/** O WinThor cria uma subpasta por ambiente dentro do spool. */
const SPOOL_DEPTH = 2;
const MAX_DEP_BYTES = 5 * 1024 * 1024;
const MAX_CENTRAL_DIR_BYTES = 4 * 1024 * 1024;

export interface ZipEntryInfo {
  name: string;
  crc32: number;
  size: number;
}

/**
 * Índice (diretório central) de um zip, lido só do fim do arquivo. Nome, tamanho e CRC ficam abertos mesmo quando o
 * conteúdo é protegido por senha, como no `.PC`: dá para conferir um arquivo sem abrir o pacote.
 */
export function readZipIndex(filePath: string): ZipEntryInfo[] | null {
  const fd = fs.openSync(filePath, 'r');
  try {
    const { size } = fs.fstatSync(fd);
    const tail = Buffer.alloc(Math.min(size, 65557));
    fs.readSync(fd, tail, 0, tail.length, size - tail.length);
    let eocd = tail.length - 22;
    while (eocd >= 0 && tail.readUInt32LE(eocd) !== 0x06054b50) eocd--;
    if (eocd < 0) return null;
    const dirSize = tail.readUInt32LE(eocd + 12);
    const dirOffset = tail.readUInt32LE(eocd + 16);
    if (dirSize > MAX_CENTRAL_DIR_BYTES || dirOffset + dirSize > size) return null;
    const dir = Buffer.alloc(dirSize);
    fs.readSync(fd, dir, 0, dirSize, dirOffset);

    const entries: ZipEntryInfo[] = [];
    for (let at = 0; at + 46 <= dir.length && dir.readUInt32LE(at) === 0x02014b50; ) {
      const nameLength = dir.readUInt16LE(at + 28);
      entries.push({
        name: dir.toString('latin1', at + 46, at + 46 + nameLength),
        crc32: dir.readUInt32LE(at + 16),
        size: dir.readUInt32LE(at + 24)
      });
      at += 46 + nameLength + dir.readUInt16LE(at + 30) + dir.readUInt16LE(at + 32);
    }
    return entries;
  } finally {
    fs.closeSync(fd);
  }
}

function findByName(dir: string, fileName: string, depth: number): string[] {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries.flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isFile() && e.name.toUpperCase() === fileName) return [full];
    return e.isDirectory() && depth > 0 ? findByName(full, fileName, depth - 1) : [];
  });
}

export type RoutineDepLookup =
  | { status: 'found'; xml: string; path: string }
  /** O pacote tem `.DEP`, mas ainda não há cópia aberta da versão instalada. */
  | { status: 'missing' }
  /** O pacote não traz `.DEP`: a rotina não exige nada. */
  | { status: 'none' };

/**
 * Acha o `.DEP` da rotina ao lado dela ou no spool do WinThor. Com o `.PC` presente, só vale a cópia com o mesmo CRC do
 * pacote: o spool guarda sobras de versões anteriores. Só com o `.EXE`, vale a mais recente.
 */
export function findRoutineDep(routinePath: string, spoolDir = WINTHOR_SPOOL_DIR): RoutineDepLookup {
  const dir = path.dirname(routinePath);
  const base = path.basename(routinePath, path.extname(routinePath)).toUpperCase();
  const depName = `${base}.DEP`;

  let expected: ZipEntryInfo | undefined;
  const packagePath = findByName(dir, `${base}.PC`, 0)[0];
  const index = packagePath ? readZipIndex(packagePath) : null;
  if (index) {
    expected = index.find((e) => e.name.trim().toUpperCase() === depName);
    if (!expected) return { status: 'none' };
  }

  const candidates = [...findByName(dir, depName, 0), ...findByName(spoolDir, depName, SPOOL_DEPTH)]
    .map((file) => ({ file, stat: fs.statSync(file) }))
    .filter(({ stat }) => stat.size > 0 && stat.size <= MAX_DEP_BYTES && (!expected || stat.size === expected.size))
    .sort((a, b) => b.stat.mtimeMs - a.stat.mtimeMs);
  for (const { file } of candidates) {
    const data = fs.readFileSync(file);
    if (!expected || zlib.crc32(data) === expected.crc32) return { status: 'found', xml: data.toString('utf8').replace(/^\uFEFF/, ''), path: file };
  }
  return { status: 'missing' };
}
