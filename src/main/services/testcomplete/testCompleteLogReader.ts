import fs from 'fs';
import path from 'path';
import { setImmediate as nextTurn } from 'timers/promises';
import { buildTestCompleteRun, normalizeLogPartName, parseLogScript } from '../../../shared/testCompleteParser';
import type { TestCompleteRun } from '../../../shared/testCompleteTypes';
import { isSafeLocalPath } from '../../utils/security';
import { decodeMhtPart, MhtTextReader } from './mhtTextReader';
import type { MhtContents } from './mhtTextReader';

const ROOT_PART = '_root.js';
const READ_CHUNK_BYTES = 1024 * 1024;
/** Tempo máximo de trabalho seguido antes de devolver a vez à janela. */
const MAX_BUSY_MS = 25;
const HOW_TO_EXPORT = 'Exporte de novo no TestComplete em File › Export Log, no formato .mht.';

export type TestCompleteLogProblem = 'path' | 'extension' | 'missing' | 'not-a-log' | 'incomplete';

/** Problema conhecido no arquivo: a mensagem já diz ao usuário como resolver. */
export class TestCompleteLogError extends Error {
  constructor(
    readonly problem: TestCompleteLogProblem,
    message: string
  ) {
    super(message);
    this.name = 'TestCompleteLogError';
  }
}

export interface ReadLogOptions {
  onProgress?: (readBytes: number, totalBytes: number) => void;
}

/** Confere o caminho antes de qualquer acesso ao disco e devolve os dados do arquivo. */
export async function checkLogFile(filePath: string): Promise<fs.Stats> {
  if (!isSafeLocalPath(filePath)) {
    throw new TestCompleteLogError('path', 'O Hub não lê direto de pasta de rede (\\\\servidor). Copie o log para uma pasta desta máquina.');
  }
  if (!/\.mht(ml)?$/i.test(filePath.trim())) {
    throw new TestCompleteLogError('extension', 'Escolha um arquivo .mht. Se o log veio em .zip ou .7z, descompacte antes.');
  }
  const stats = await fs.promises.stat(filePath).catch(() => null);
  if (!stats?.isFile()) throw new TestCompleteLogError('missing', 'O arquivo não foi encontrado. Ele pode ter sido movido ou apagado.');
  return stats;
}

/** `wanted` escolhe as partes cujo conteúdo fica na memória; das outras fica só a posição no arquivo. */
export async function readMhtFile(
  filePath: string,
  wanted: (location: string) => string | null,
  onChunk?: (readBytes: number) => void
): Promise<MhtContents> {
  const reader = new MhtTextReader(wanted);
  let readBytes = 0;
  for await (const chunk of fs.createReadStream(filePath, { highWaterMark: READ_CHUNK_BYTES })) {
    reader.push(chunk as Buffer);
    readBytes += (chunk as Buffer).length;
    onChunk?.(readBytes);
  }
  return reader.finish();
}

const scriptName = (location: string): string | null => {
  const name = normalizeLogPartName(location);
  return name.endsWith('.js') ? name : null;
};

/** Uma parte ilegível fica de fora: o cenário dela entra em `scenariosWithoutDetail`, e o resto do log continua valendo. */
async function parseParts(contents: MhtContents): Promise<Map<string, unknown>> {
  const parsed = new Map<string, unknown>();
  let busySince = Date.now();
  for (const [name, part] of contents.parts) {
    try {
      parsed.set(name, parseLogScript(decodeMhtPart(part)));
    } catch {
      // Os scripts do próprio visualizador do TestComplete caem aqui; não têm dados.
    }
    if (Date.now() - busySince > MAX_BUSY_MS) {
      await nextTurn();
      busySince = Date.now();
    }
  }
  return parsed;
}

/** Lê um log exportado pelo TestComplete. O arquivo não é alterado, e o conteúdo dele nunca é executado. */
export async function readTestCompleteLog(filePath: string, options: ReadLogOptions = {}): Promise<TestCompleteRun> {
  const { size } = await checkLogFile(filePath);
  const contents = await readMhtFile(filePath, scriptName, (readBytes) => options.onProgress?.(readBytes, size));
  const parsed = await parseParts(contents);
  const root = parsed.get(ROOT_PART);
  if (root === undefined) {
    if (contents.isMultipart && !contents.closed) {
      throw new TestCompleteLogError('incomplete', `O arquivo está incompleto: a cópia ou o download pode ter sido interrompido. ${HOW_TO_EXPORT}`);
    }
    throw new TestCompleteLogError('not-a-log', `Este .mht não parece um log do TestComplete. ${HOW_TO_EXPORT}`);
  }
  return buildTestCompleteRun(root, { fileName: path.basename(filePath), read: (name) => parsed.get(name) });
}
