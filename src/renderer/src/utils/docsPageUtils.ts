import type { DocFileInfo } from '../../../shared/types';

/** Rótulo de fonte que representa "sem filtro" no seletor de fontes de documentação. */
export const ALL_SOURCES_FILTER = 'TODOS';

/**
 * Filtra os arquivos indexados pela fonte selecionada (`sourceFilter`) e por um termo de
 * busca no título, aplicados em conjunto (E lógico).
 */
export function filterDocFiles(
  files: DocFileInfo[],
  sourceFilter: string,
  fileFilter: string
): DocFileInfo[] {
  return files.filter((f) => {
    if (sourceFilter !== ALL_SOURCES_FILTER && f.sourceLabel !== sourceFilter) return false;
    if (fileFilter.trim() && !f.title.toLowerCase().includes(fileFilter.toLowerCase())) return false;
    return true;
  });
}

/** Rótulo da "pasta" de arquivos sem diretório pai no título. */
export const ROOT_FOLDER_LABEL = '(raiz)';

/** Pasta (diretório pai imediato) de um arquivo indexado, derivada do título. */
export function docFileFolder(file: DocFileInfo): string {
  const parts = file.title.split(/[\\/]/);
  return parts.length > 1 ? parts[parts.length - 2] || ROOT_FOLDER_LABEL : ROOT_FOLDER_LABEL;
}

/** Quantos arquivos há em cada fonte (`sourceLabel`), ordenado por nome. */
export function countFilesBySource(files: DocFileInfo[]): Array<{ label: string; count: number }> {
  const counts = new Map<string, number>();
  for (const f of files) counts.set(f.sourceLabel, (counts.get(f.sourceLabel) ?? 0) + 1);
  return Array.from(counts, ([label, count]) => ({ label, count })).sort((a, b) => a.label.localeCompare(b.label));
}

/** Pastas com a contagem de arquivos, ordenadas por nome; `(raiz)` vai por último. */
export function groupFilesByFolder(files: DocFileInfo[]): Array<{ folder: string; count: number }> {
  const counts = new Map<string, number>();
  for (const f of files) {
    const folder = docFileFolder(f);
    counts.set(folder, (counts.get(folder) ?? 0) + 1);
  }
  return Array.from(counts, ([folder, count]) => ({ folder, count })).sort((a, b) => {
    if (a.folder === ROOT_FOLDER_LABEL) return 1;
    if (b.folder === ROOT_FOLDER_LABEL) return -1;
    return a.folder.localeCompare(b.folder);
  });
}

/** Arquivo do disco (o id é um caminho); página do Confluence e issue do Jira não têm o que abrir no editor. */
export function isLocalDoc(id: string): boolean {
  return /[\\/]/.test(id);
}

/** Texto a mostrar no leitor. `null` é falha de leitura, e não arquivo vazio. */
export function describeDocContent(text: string | null): string {
  if (text === null) return 'Não foi possível ler este documento no Hub. Se for um arquivo, ele pode ter sido movido ou apagado: clique em Atualizar. Se for do Confluence ou do Jira, confira a conexão em Configurar.';
  return text || '(Arquivo vazio)';
}
