import fs from 'fs';
import { Transform } from 'stream';
import { pipeline } from 'stream/promises';
import zlib from 'zlib';

/** Item de um zip. `offset` é o do cabeçalho local; os tamanhos vêm do índice, já resolvidos pelo zip64. */
export interface ZipItem {
  name: string;
  crc32: number;
  size: number;
  compressedSize: number;
  method: number;
  encrypted: boolean;
  offset: number;
}

const MAX_INDEX_BYTES = 64 * 1024 * 1024;
const U32 = 0xffffffff;

async function readAt(file: fs.promises.FileHandle, position: number, length: number): Promise<Buffer> {
  const buffer = Buffer.alloc(length);
  const { bytesRead } = await file.read(buffer, 0, length, position);
  if (bytesRead < length) throw new Error('O arquivo zip está incompleto.');
  return buffer;
}

/** Índice do zip, inclusive acima de 4 GB (zip64). Lê só o fim do arquivo: um pacote de 8 GB abre na hora. */
export async function readZipItems(filePath: string): Promise<ZipItem[]> {
  const file = await fs.promises.open(filePath, 'r');
  try {
    const { size } = await file.stat();
    const tailStart = Math.max(0, size - 65557);
    const tail = await readAt(file, tailStart, size - tailStart);
    let eocd = tail.length - 22;
    while (eocd >= 0 && tail.readUInt32LE(eocd) !== 0x06054b50) eocd--;
    if (eocd < 0) throw new Error('O arquivo não é um zip válido ou o download não terminou.');
    let indexSize = tail.readUInt32LE(eocd + 12);
    let indexOffset = tail.readUInt32LE(eocd + 16);
    if (eocd >= 20 && tail.readUInt32LE(eocd - 20) === 0x07064b50) {
      const end = await readAt(file, Number(tail.readBigUInt64LE(eocd - 12)), 56);
      if (end.readUInt32LE(0) !== 0x06064b50) throw new Error('O índice do zip está corrompido.');
      indexSize = Number(end.readBigUInt64LE(40));
      indexOffset = Number(end.readBigUInt64LE(48));
    }
    if (indexSize > MAX_INDEX_BYTES || indexOffset + indexSize > size) throw new Error('O índice do zip está corrompido.');
    const index = await readAt(file, indexOffset, indexSize);

    const items: ZipItem[] = [];
    for (let at = 0; at + 46 <= index.length && index.readUInt32LE(at) === 0x02014b50; ) {
      const flags = index.readUInt16LE(at + 8);
      const nameEnd = at + 46 + index.readUInt16LE(at + 28);
      const extraEnd = nameEnd + index.readUInt16LE(at + 30);
      const item: ZipItem = {
        name: index.toString(flags & 0x800 ? 'utf8' : 'latin1', at + 46, nameEnd),
        method: index.readUInt16LE(at + 10),
        crc32: index.readUInt32LE(at + 16),
        compressedSize: index.readUInt32LE(at + 20),
        size: index.readUInt32LE(at + 24),
        offset: index.readUInt32LE(at + 42),
        encrypted: Boolean(flags & 1)
      };
      for (let extra = nameEnd; extra + 4 <= extraEnd; extra += 4 + index.readUInt16LE(extra + 2)) {
        if (index.readUInt16LE(extra) !== 1) continue;
        // Só vêm, nesta ordem, os campos que não couberam em 32 bits
        let field = extra + 4;
        for (const key of ['size', 'compressedSize', 'offset'] as const) {
          if (item[key] !== U32) continue;
          item[key] = Number(index.readBigUInt64LE(field));
          field += 8;
        }
      }
      items.push(item);
      at = extraEnd + index.readUInt16LE(at + 32);
    }
    return items;
  } finally {
    await file.close();
  }
}

/** Passa o conteúdo adiante contando tamanho e CRC, e corta quem for maior do que o esperado. */
export function crcMeter(expectedSize?: number): { stream: Transform; result: () => { size: number; crc32: number } } {
  let size = 0;
  let crc = 0;
  const stream = new Transform({
    transform(chunk: Buffer, _enc, done) {
      size += chunk.length;
      if (expectedSize !== undefined && size > expectedSize) return done(new Error('O conteúdo é maior do que o índice do zip diz.'));
      crc = zlib.crc32(chunk, crc);
      done(null, chunk);
    }
  });
  return { stream, result: () => ({ size, crc32: crc >>> 0 }) };
}

/** Extrai um item para `dest` (que não pode existir) e confere tamanho e CRC. Quem chama decide o caminho. */
export async function extractZipItem(filePath: string, item: ZipItem, dest: string, signal?: AbortSignal): Promise<void> {
  if (item.encrypted) throw new Error('O zip tem senha.');
  if (item.method !== 0 && item.method !== 8) throw new Error('O zip usa uma compressão que o Hub não lê. Compacte de novo no formato zip comum.');
  const file = await fs.promises.open(filePath, 'r');
  let start: number;
  try {
    const header = await readAt(file, item.offset, 30);
    if (header.readUInt32LE(0) !== 0x04034b50) throw new Error('O zip está corrompido.');
    start = item.offset + 30 + header.readUInt16LE(26) + header.readUInt16LE(28);
  } finally {
    await file.close();
  }
  if (item.compressedSize === 0) {
    await fs.promises.writeFile(dest, '', { flag: 'wx' });
    return;
  }
  const meter = crcMeter(item.size);
  const source = fs.createReadStream(filePath, { start, end: start + item.compressedSize - 1 });
  const target = fs.createWriteStream(dest, { flags: 'wx' });
  if (item.method === 8) await pipeline(source, zlib.createInflateRaw(), meter.stream, target, { signal });
  else await pipeline(source, meter.stream, target, { signal });
  const got = meter.result();
  if (got.size !== item.size || got.crc32 !== item.crc32) throw new Error('O conteúdo não confere com o índice do zip (arquivo corrompido).');
}
