/**
 * OpenWiki: documentação técnica que a esteira de CI da Engenharia gera e mantém na pasta `openwiki/` da raiz de cada
 * repositório. O Hub consome essa pasta em vez de mapear o código ele mesmo (ver docs/decisions/0009).
 */

/** Nome da pasta que a esteira cria na raiz do repositório. */
export const OPENWIKI_DIR = 'openwiki';

/** Página de entrada que toda pasta do OpenWiki tem; é ela que diz que a pasta é do OpenWiki. */
export const OPENWIKI_INDEX = 'index.md';

/** Arquivo que o OpenWiki grava a cada verificação de atualização. */
export const OPENWIKI_LAST_UPDATE = '.last-update.json';

/** Arquivos da raiz da pasta que não são documentação: o histórico das execuções e o pedido do time ao gerador. */
const NOT_DOCS = new Set(['log.md', 'instructions.md']);

/** Diz se o arquivo (caminho relativo à pasta `openwiki/`, com `/`) fica de fora da documentação. */
export function isOpenWikiNonDoc(relPath: string): boolean {
  return !relPath.includes('/') && NOT_DOCS.has(relPath.toLowerCase());
}

/** Páginas de entrada primeiro na revisão: `index.md` (0), `quickstart.md` (1), o resto (2). */
export function openWikiEntryRank(relPath: string): number {
  const name = relPath.toLowerCase();
  if (name === OPENWIKI_INDEX) return 0;
  if (name === 'quickstart.md') return 1;
  return 2;
}

/** A pasta se chama `openwiki` (sem diferenciar maiúsculas)? */
export function isOpenWikiDirName(name: string): boolean {
  return name.toLowerCase() === OPENWIKI_DIR;
}
