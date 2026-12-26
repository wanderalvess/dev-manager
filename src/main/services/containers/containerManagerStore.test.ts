import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ContainerEnvironment } from '../../../shared/types';
import { ContainerManagerStore } from './containerManagerStore';

const group = (id: string): ContainerEnvironment => ({ id, name: id, color: '#000000', containers: [] });

describe('ContainerManagerStore', () => {
  let dir: string;
  let file: string;
  let store: ContainerManagerStore;
  const add = (id: string) => store.update((c) => void c.environments.push(group(id)));

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'container-manager-'));
    file = path.join(dir, 'sub', 'environments.json');
    store = new ContainerManagerStore(() => file);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('arquivo ausente é lista vazia, e a primeira gravação cria a pasta', () => {
    expect(store.load().environments).toEqual([]);
    add('a');
    add('b');
    expect(store.load().environments.map((e) => e.id)).toEqual(['a', 'b']);
  });

  it.each(['{ "environments": [ {"id": "a"', '[]', '{ "environments": {} }', '{ "environments": [null] }'])('conteúdo inválido recusa a gravação e fica como estava: %s', (text) => {
    fs.mkdirSync(path.dirname(file));
    fs.writeFileSync(file, text);
    expect(() => store.load()).toThrow(/Nada foi alterado\. .+ Corrija o arquivo/);
    expect(() => add('novo')).toThrow('não pôde ser lido');
    expect(fs.readFileSync(file, 'utf-8')).toBe(text);
  });

  it('arquivo ocupado na leitura recusa a gravação e mantém os grupos', () => {
    add('a');
    const before = fs.readFileSync(file, 'utf-8');
    vi.spyOn(fs, 'readFileSync').mockImplementationOnce(() => {
      throw Object.assign(new Error('EBUSY'), { code: 'EBUSY' });
    });
    expect(() => add('novo')).toThrow('Outro programa');
    expect(fs.readFileSync(file, 'utf-8')).toBe(before);
  });

  it('lê o formato antigo, com nomes soltos e esperas à parte, e arquivo com BOM', () => {
    fs.mkdirSync(path.dirname(file));
    fs.writeFileSync(file, '\uFEFF{"environments":[{"id":"a","name":"A","containers":["db"],"delays":{"db":5}}]}');
    expect(store.load().environments[0].containers).toEqual([{ id: 'db', name: 'db', delay: 5 }]);
  });

  it('não regrava quando não há o que mudar', () => {
    store.update(() => false);
    expect(fs.existsSync(file)).toBe(false);
  });
});
