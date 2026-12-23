import fs from 'fs';

export const PARTIAL_SUFFIX = '.parcial';

/** Grava ao lado e troca no fim: se faltar espaço no meio, o arquivo anterior continua inteiro. */
export async function writeWhole(filePath: string, content: string): Promise<void> {
  const partial = filePath + PARTIAL_SUFFIX;
  try {
    await fs.promises.writeFile(partial, content, 'utf-8');
    await fs.promises.rename(partial, filePath);
  } catch (err) {
    await fs.promises.rm(partial, { force: true }).catch(() => undefined);
    throw err;
  }
}
