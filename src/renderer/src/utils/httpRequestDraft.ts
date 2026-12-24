import type { HttpCollection, HttpRequestItem, HttpResponseData } from '../../../shared/types';

export function newHttpId(): string {
  return Math.random().toString(36).substring(2, 9);
}

/** Só o que a pessoa edita: datas, coleção e exemplos não contam como alteração. */
const editableContent = ({ name, method, url, params, headers, body, auth }: HttpRequestItem): string =>
  JSON.stringify([name, method, url, params ?? [], headers ?? [], body ?? null, auth ?? null]);

/** `baseline` é a requisição como foi aberta ou salva; sem ela, o conteúdo só existe na tela. */
export function hasUnsavedEdits(current: HttpRequestItem, baseline: HttpRequestItem | null): boolean {
  return !baseline || editableContent(current) !== editableContent(baseline);
}

/** Coleção onde salvar: a da requisição, se ainda existir; senão a primeira. `undefined` pede uma nova. */
export function resolveSaveLocation(
  request: HttpRequestItem,
  collections: HttpCollection[]
): { collectionId?: string; folderId?: string } {
  const own = collections.find((c) => c.id === request.collectionId);
  if (own) return { collectionId: own.id, folderId: request.folderId };
  return { collectionId: collections[0]?.id, folderId: undefined };
}

/**
 * A tela depois de salvar: `sent` é a requisição que estava aberta ao clicar e `saved` a que foi gravada. O que a pessoa
 * digitou enquanto gravava continua, e uma requisição aberta nesse meio tempo não é trocada pela salva.
 */
export function afterSave(onScreen: HttpRequestItem, sent: HttpRequestItem, saved: HttpRequestItem): HttpRequestItem {
  if (onScreen.id !== sent.id) return onScreen;
  return {
    ...onScreen,
    id: saved.id,
    name: onScreen.name === sent.name ? saved.name : onScreen.name,
    collectionId: saved.collectionId,
    folderId: saved.folderId
  };
}

/** Requisição de uma chamada do histórico, ligada de novo à original quando ela ainda está salva. */
export function requestFromHistory(item: HttpResponseData, collections: HttpCollection[]): HttpRequestItem | null {
  const snapshot = item.requestSnapshot;
  if (!snapshot) return null;
  const saved = item.requestId
    ? collections.flatMap((c) => c.requests.map((request) => ({ request, collectionId: c.id }))).find(({ request }) => request.id === item.requestId)
    : undefined;
  return {
    ...saved?.request,
    id: saved?.request.id ?? newHttpId(),
    collectionId: saved?.collectionId,
    folderId: saved?.request.folderId,
    name: snapshot.name || saved?.request.name || 'Chamada do Histórico',
    method: snapshot.method || 'GET',
    url: snapshot.url || '',
    params: snapshot.params || [],
    headers: snapshot.headers || [],
    body: snapshot.body || { mode: 'none' },
    auth: snapshot.auth || { type: 'none' }
  };
}
