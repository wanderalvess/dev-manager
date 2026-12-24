import { describe, expect, it } from 'vitest';
import type { HttpCollection, HttpRequestItem, HttpResponseData } from '../../../shared/types';
import { hasUnsavedEdits, requestFromHistory, resolveSaveLocation } from './httpRequestDraft';

const makeRequest = (patch: Partial<HttpRequestItem> = {}): HttpRequestItem => ({
  id: 'r1',
  name: 'Login',
  method: 'GET',
  url: 'http://localhost/login',
  params: [],
  headers: [],
  body: { mode: 'none' },
  auth: { type: 'none' },
  ...patch
});

const makeCollection = (id: string, requests: HttpRequestItem[] = []): HttpCollection => ({ id, name: id, folders: [], requests });

describe('hasUnsavedEdits', () => {
  it('só o conteúdo conta: datas e coleção não são edição', () => {
    const saved = makeRequest({ updatedAt: 1 });
    expect(hasUnsavedEdits(makeRequest({ updatedAt: 2, collectionId: 'c1' }), saved)).toBe(false);
    expect(hasUnsavedEdits(makeRequest({ body: { mode: 'raw-json', raw: '{}' } }), saved)).toBe(true);
  });

  it('sem versão salva o conteúdo só existe na tela', () => {
    expect(hasUnsavedEdits(makeRequest(), null)).toBe(true);
  });
});

describe('resolveSaveLocation', () => {
  it('mantém coleção e pasta quando a coleção existe', () => {
    const request = makeRequest({ collectionId: 'c2', folderId: 'f1' });
    expect(resolveSaveLocation(request, [makeCollection('c1'), makeCollection('c2')])).toEqual({ collectionId: 'c2', folderId: 'f1' });
  });

  it('coleção excluída: vai para a primeira, fora de pasta, ou pede uma nova', () => {
    const request = makeRequest({ collectionId: 'apagada', folderId: 'f1' });
    expect(resolveSaveLocation(request, [makeCollection('c1')])).toEqual({ collectionId: 'c1', folderId: undefined });
    expect(resolveSaveLocation(request, []).collectionId).toBeUndefined();
  });
});

describe('requestFromHistory', () => {
  const item = { id: 'h1', requestId: 'r1', requestSnapshot: makeRequest({ url: 'http://antiga' }) } as unknown as HttpResponseData;

  it('volta para a coleção e a pasta da original', () => {
    const collections = [makeCollection('c1'), makeCollection('c2', [makeRequest({ folderId: 'f1' })])];
    expect(requestFromHistory(item, collections)).toMatchObject({ id: 'r1', collectionId: 'c2', folderId: 'f1', url: 'http://antiga' });
  });

  it('original excluída: vira uma requisição nova', () => {
    const restored = requestFromHistory(item, [makeCollection('c1')])!;
    expect(restored.id).not.toBe('r1');
    expect(restored.collectionId).toBeUndefined();
  });

  it('sem os dados da chamada não há o que restaurar', () => {
    expect(requestFromHistory({ id: 'h2' } as HttpResponseData, [])).toBeNull();
  });
});
