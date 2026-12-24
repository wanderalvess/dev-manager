/** Leitor de ZIP para o `.xlsx`, com o descompactador do próprio navegador. Só entende o que o Excel escreve. */

const END_OF_DIRECTORY = 0x06054b50;
const DIRECTORY_ENTRY = 0x02014b50;
const STORED = 0;
const DEFLATED = 8;

/** Um arquivo pequeno pode virar gigabytes ao abrir ("zip bomb"). */
export const MAX_UNZIPPED_BYTES = 300 * 1024 * 1024;

interface Entry {
  method: number;
  start: number;
  size: number;
}

export interface ZipReader {
  has(name: string): boolean;
  /** Conteúdo como texto, ou null quando o arquivo não existe no ZIP. */
  text(name: string): Promise<string | null>;
}

export function openZip(bytes: Uint8Array, maxBytes = MAX_UNZIPPED_BYTES): ZipReader {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // O fim do diretório pode ter um comentário depois, de até 64 KB
  let end = bytes.length - 22;
  const limit = Math.max(0, end - 0xffff);
  while (end >= limit && (end < 0 || view.getUint32(end, true) !== END_OF_DIRECTORY)) end--;
  if (end < limit || end < 0) throw new Error('O arquivo não é um .xlsx válido.');

  const entries = new Map<string, Entry>();
  let pos = view.getUint32(end + 16, true);
  for (let i = view.getUint16(end + 10, true); i > 0; i--) {
    if (pos + 46 > bytes.length || view.getUint32(pos, true) !== DIRECTORY_ENTRY) throw new Error('O arquivo .xlsx está corrompido.');
    const nameLength = view.getUint16(pos + 28, true);
    const name = new TextDecoder().decode(bytes.subarray(pos + 46, pos + 46 + nameLength));
    const local = view.getUint32(pos + 42, true);
    if (local + 30 > bytes.length) throw new Error('O arquivo .xlsx está corrompido.');
    entries.set(name, {
      method: view.getUint16(pos + 10, true),
      start: local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true),
      size: view.getUint32(pos + 20, true)
    });
    pos += 46 + nameLength + view.getUint16(pos + 30, true) + view.getUint16(pos + 32, true);
  }

  let budget = maxBytes;
  const spend = (size: number) => {
    budget -= size;
    if (budget < 0) throw new Error('O arquivo fica grande demais depois de descompactado.');
  };

  const inflate = async (data: Uint8Array): Promise<string> => {
    const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const reader = stream.getReader();
    const decoder = new TextDecoder();
    let out = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return out + decoder.decode();
      try {
        spend(value.length);
      } catch (err) {
        await reader.cancel();
        throw err;
      }
      out += decoder.decode(value, { stream: true });
    }
  };

  return {
    has: (name) => entries.has(name),
    text: async (name) => {
      const entry = entries.get(name);
      if (!entry) return null;
      const data = bytes.subarray(entry.start, entry.start + entry.size);
      if (entry.method === DEFLATED) return inflate(data);
      if (entry.method !== STORED) throw new Error('O arquivo usa uma compactação que o Hub não lê. Salve de novo pelo Excel como .xlsx.');
      spend(data.length);
      return new TextDecoder().decode(data);
    }
  };
}
