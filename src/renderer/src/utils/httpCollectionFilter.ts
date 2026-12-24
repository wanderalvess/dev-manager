import type { HttpCollection, HttpFolder, HttpRequestItem, HttpResponseData } from '../../../shared/types';

export interface HttpCollectionView {
  folders: Array<{ folder: HttpFolder; requests: HttpRequestItem[] }>;
  /** Requisições fora de pasta (ou de uma pasta que não existe mais). */
  rootRequests: HttpRequestItem[];
}

const includes = (text: string | undefined, term: string): boolean => (text ?? '').toLowerCase().includes(term);

/**
 * O que a coleção mostra na barra lateral com a busca digitada; `null` quando nada nela casa.
 * Nome de coleção ou de pasta que casa traz tudo o que está dentro.
 */
export function filterHttpCollection(collection: HttpCollection, search: string): HttpCollectionView | null {
  const term = search.trim().toLowerCase();
  const showAll = !term || includes(collection.name, term);
  const matches = (request: HttpRequestItem) => showAll || includes(request.name, term) || includes(request.url, term);
  const collectionFolders = collection.folders ?? [];
  const folderIds = new Set(collectionFolders.map((folder) => folder.id));

  const folders = collectionFolders
    .map((folder) => {
      const inside = collection.requests.filter((request) => request.folderId === folder.id);
      const showFolder = showAll || includes(folder.name, term);
      return { folder, requests: showFolder ? inside : inside.filter(matches), showFolder };
    })
    .filter((item) => item.showFolder || item.requests.length > 0)
    .map(({ folder, requests }) => ({ folder, requests }));
  const rootRequests = collection.requests.filter((request) => (!request.folderId || !folderIds.has(request.folderId)) && matches(request));

  if (!showAll && folders.length === 0 && rootRequests.length === 0) return null;
  return { folders, rootRequests };
}

/** Chamadas do histórico cujo nome ou URL contém o texto buscado. */
export function filterHttpHistory(history: HttpResponseData[], search: string): HttpResponseData[] {
  const term = search.trim().toLowerCase();
  if (!term) return history;
  return history.filter((item) => includes(item.requestSnapshot?.name, term) || includes(item.requestSnapshot?.url, term));
}
