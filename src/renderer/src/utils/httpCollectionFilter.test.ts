import { describe, expect, it } from 'vitest';
import type { HttpCollection, HttpRequestItem, HttpResponseData } from '../../../shared/types';
import { filterHttpCollection, filterHttpHistory } from './httpCollectionFilter';

const makeRequest = (id: string, patch: Partial<HttpRequestItem> = {}): HttpRequestItem => ({
  id,
  name: id,
  method: 'GET',
  url: `http://localhost/${id}`,
  params: [],
  headers: [],
  body: { mode: 'none' },
  auth: { type: 'none' },
  ...patch
});

const collection: HttpCollection = {
  id: 'c1',
  name: 'Vendas',
  folders: [
    { id: 'f1', name: 'Pedidos', collectionId: 'c1' },
    { id: 'f2', name: 'Clientes', collectionId: 'c1' }
  ],
  requests: [
    makeRequest('listar', { folderId: 'f1' }),
    makeRequest('faturar', { folderId: 'f1' }),
    makeRequest('buscar', { folderId: 'f2' }),
    makeRequest('login'),
    makeRequest('orfa', { folderId: 'pasta-apagada' })
  ]
};

const ids = (requests: HttpRequestItem[]) => requests.map((r) => r.id);

describe('filterHttpCollection', () => {
  it('sem busca mostra tudo, e a requisição de pasta apagada aparece na raiz', () => {
    const view = filterHttpCollection(collection, '  ')!;
    expect(view.folders.map((f) => ids(f.requests))).toEqual([['listar', 'faturar'], ['buscar']]);
    expect(ids(view.rootRequests)).toEqual(['login', 'orfa']);
  });

  it('acha requisição fora de pasta pelo nome ou pela URL', () => {
    const view = filterHttpCollection(collection, 'LOGIN')!;
    expect(view.folders).toEqual([]);
    expect(ids(view.rootRequests)).toEqual(['login']);
    expect(ids(filterHttpCollection(collection, 'localhost/orfa')!.rootRequests)).toEqual(['orfa']);
  });

  it('dentro da pasta ficam só as que casam; se a pasta casa, vem inteira', () => {
    expect(filterHttpCollection(collection, 'faturar')!.folders.map((f) => ids(f.requests))).toEqual([['faturar']]);
    expect(filterHttpCollection(collection, 'pedidos')!.folders.map((f) => ids(f.requests))).toEqual([['listar', 'faturar']]);
  });

  it('coleção sem resultado some; coleção que casa pelo nome vem inteira', () => {
    expect(filterHttpCollection(collection, 'nada disso')).toBeNull();
    expect(ids(filterHttpCollection(collection, 'vendas')!.rootRequests)).toEqual(['login', 'orfa']);
  });
});

describe('filterHttpHistory', () => {
  it('filtra pelo nome e pela URL da chamada', () => {
    const history = [
      { id: '1', requestSnapshot: makeRequest('login') },
      { id: '2', requestSnapshot: makeRequest('faturar') },
      { id: '3' }
    ] as HttpResponseData[];
    expect(filterHttpHistory(history, 'fatu').map((h) => h.id)).toEqual(['2']);
    expect(filterHttpHistory(history, '')).toHaveLength(3);
  });
});
