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

/** A pasta se chama `openwiki` (sem diferenciar maiúsculas)? */
export function isOpenWikiDirName(name: string): boolean {
  return name.toLowerCase() === OPENWIKI_DIR;
}
