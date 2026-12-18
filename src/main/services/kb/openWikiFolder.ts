import fs from 'fs';
import path from 'path';
import type { KbOpenWikiInfo } from '../../../shared/knowledgeBaseTypes';
import { isOpenWikiDirName, isOpenWikiNonDoc, OPENWIKI_DIR, OPENWIKI_INDEX, OPENWIKI_LAST_UPDATE } from '../../../shared/openWiki';

const MAX_PAGES_COUNTED = 5000;

/** A pasta é uma `openwiki/` gerada pela esteira: tem esse nome e a página de entrada `index.md`. */
export function isOpenWikiFolder(dir: string): boolean {
  return isOpenWikiDirName(path.basename(dir)) && fs.existsSync(path.join(dir, OPENWIKI_INDEX));
}

/** Conta as páginas `.md` da pasta, sem as pastas de metadados (`.claims/`...) e sem `log.md`/`INSTRUCTIONS.md`. */
function countPages(root: string): number {
  let count = 0;
  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (count >= MAX_PAGES_COUNTED) return;
      if (entry.name.startsWith('.')) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.md$/i.test(entry.name) && !isOpenWikiNonDoc(path.relative(root, full).split(path.sep).join('/'))) count += 1;
    }
  };
  walk(root);
  return count;
}

const mtimeIso = (file: string): string | null => {
  try {
    return fs.statSync(file).mtime.toISOString();
  } catch {
    return null;
  }
};

/**
 * Procura a pasta do OpenWiki num projeto: `<projeto>/openwiki/`, ou o próprio caminho quando já é a pasta.
 * Devolve `null` quando o projeto não tem (a esteira ainda não rodou nele).
 */
export function findOpenWiki(projectPath: string): KbOpenWikiInfo | null {
  const root = path.resolve(projectPath);
  const dir = isOpenWikiFolder(root) ? root : path.join(root, OPENWIKI_DIR);
  if (!isOpenWikiFolder(dir) || !fs.statSync(dir).isDirectory()) return null;
  return {
    path: dir,
    pages: countPages(dir),
    updatedAt: mtimeIso(path.join(dir, OPENWIKI_LAST_UPDATE)) ?? mtimeIso(path.join(dir, OPENWIKI_INDEX))
  };
}
