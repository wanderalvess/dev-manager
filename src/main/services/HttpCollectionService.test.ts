import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HttpCollectionService } from './HttpCollectionService';
import type { HttpCollection, HttpRequestItem } from '../../shared/httpClientTypes';

const makeRequest = (patch: Partial<HttpRequestItem> = {}): HttpRequestItem => ({
  id: 'r1',
  name: 'Login',
  method: 'GET',
  url: 'http://localhost/login',
  params: [],
  headers: [],
  body: { mode: 'none' },
  auth: { type: 'none' },
  collectionId: 'c1',
  ...patch
});

const makeCollection = (patch: Partial<HttpCollection> = {}): HttpCollection => ({
  id: 'c1',
  name: 'Minhas requisições',
  folders: [],
  requests: [],
  ...patch
});

describe('HttpCollectionService', () => {
  let dir: string;
  let service: HttpCollectionService;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'http-collections-'));
    service = new HttpCollectionService(dir);
  });

  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('grava a requisição na coleção e atualiza a que já existe', () => {
    service.saveCollection(makeCollection());
    service.saveRequest(makeRequest());
    service.saveRequest(makeRequest({ name: 'Login novo' }));
    expect(service.getCollections()[0].requests.map((r) => r.name)).toEqual(['Login novo']);
  });

  it('recusa salvar numa coleção que não existe mais, em vez de fingir que salvou', () => {
    service.saveCollection(makeCollection());
    service.deleteCollection('c1');
    expect(() => service.saveRequest(makeRequest())).toThrow(/coleção/i);
    expect(() => service.saveRequest(makeRequest({ collectionId: undefined }))).toThrow(/coleção/i);
  });

  it('avisa quando o arquivo está ilegível e não grava por cima dele', () => {
    const file = path.join(dir, 'collections.json');
    fs.writeFileSync(file, '{quebrado', 'utf-8');
    expect(() => service.getCollections()).toThrow(/collections\.json/);
    expect(() => service.saveCollection(makeCollection())).toThrow();
    expect(fs.readFileSync(file, 'utf-8')).toBe('{quebrado');
  });

  it('ambientes ilegíveis: avisa e não troca o arquivo pelo ambiente padrão', () => {
    const file = path.join(dir, 'environments.json');
    fs.writeFileSync(file, '[quebrado', 'utf-8');
    expect(() => service.getEnvironments()).toThrow(/environments\.json/);
    expect(() => service.saveEnvironments([])).toThrow(/environments\.json/);
    expect(() => service.updateEnvironmentToken('e1', 'abc')).toThrow();
    expect(fs.readFileSync(file, 'utf-8')).toBe('[quebrado');
  });

  it('sem ambientes ainda, cria e grava o padrão', () => {
    const [created] = service.getEnvironments();
    expect(created.variables.map((v) => v.key)).toContain('host');
    expect(service.getEnvironments()[0].id).toBe(created.id);
  });

  it('sem arquivo ainda, a lista é vazia', () => {
    expect(service.getCollections()).toEqual([]);
  });
});
