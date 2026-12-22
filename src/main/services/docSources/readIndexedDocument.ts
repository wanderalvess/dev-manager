import fs from 'fs';
import path from 'path';
import { isSafePath } from '../../utils/security';
import type { DocSource, DocSourceEntry } from './DocSource';
import { DOC_EXTENSIONS, LocalFolderSource } from './LocalFolderSource';

const MAX_PREVIEW_TEXT_BYTES = 2 * 1024 * 1024;
const PLAIN_TEXT_EXTENSIONS = ['.md', '.mdx', '.txt'];

/** Lê um documento do disco, extraindo o texto de PDF e Word. `null` se estiver fora das pastas permitidas ou não existir. */
export async function readLocalDocument(filePath: string, allowedDirs: string[]): Promise<string | null> {
  const root = allowedDirs.find((dir) => dir && isSafePath(filePath, dir));
  const ext = path.extname(filePath).toLowerCase();
  if (!root || !DOC_EXTENSIONS.includes(ext) || !fs.existsSync(filePath)) return null;
  if (PLAIN_TEXT_EXTENSIONS.includes(ext) && fs.statSync(filePath).size > MAX_PREVIEW_TEXT_BYTES) {
    return '(Arquivo muito grande para ler aqui. Abra no editor.)';
  }
  return new LocalFolderSource(root).readContent({ id: filePath, title: path.basename(filePath), mtimeMs: 0 });
}

/** Lê uma página ou issue remota (Confluence, Jira) pela fonte que a indexou. `null` se a fonte não está mais configurada. */
export async function readFromSource(sources: DocSource[], sourceId: string, entry: DocSourceEntry): Promise<string | null> {
  const source = sources.find((s) => s.id === sourceId);
  return source ? source.readContent(entry) : null;
}
