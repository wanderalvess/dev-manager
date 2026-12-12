import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ConfigService } from '../ConfigService';
import { KnowledgeBaseService } from './KnowledgeBaseService';

let dir: string;

const build = (sourcePath: string) =>
  new KnowledgeBaseService({
    getSettings: () => ({ knowledgeBase: { enabled: true, baseUrl: 'http://127.0.0.1:9', apiKey: 'k', sourcePath } }),
    getConfigFilePath: () => path.join(dir, 'config.json')
  } as unknown as ConfigService);

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-links-'));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('KnowledgeBaseService: vínculos do related-map.yml', () => {
  it('sem o arquivo, devolve vazio e indica que ainda não existe', () => {
    const res = build(dir).getRelatedLinks();
    expect(res.exists).toBe(false);
    expect(res.links).toEqual({});
    expect(res.path).toBe(path.join(dir, 'docs', 'related-map.yml'));
  });

  it('grava, lê, troca e desfaz um vínculo', () => {
    const service = build(dir);
    expect(service.setRelatedLinks('mod:a.md', ['docs/A.txt']).links).toEqual({ 'mod:a.md': ['docs/A.txt'] });
    expect(service.setRelatedLinks('mod:a.md', ['docs/B.txt']).links).toEqual({ 'mod:a.md': ['docs/B.txt'] });
    expect(service.setRelatedLinks('mod:a.md', []).links).toEqual({});
    expect(fs.existsSync(path.join(dir, 'docs', 'related-map.yml'))).toBe(true);
  });

  it('recusa ids inválidos e pasta não configurada', () => {
    expect(() => build(dir).setRelatedLinks('mod:a.md', ['x\ny'])).toThrow(/inválidos/);
    expect(() => build('').getRelatedLinks()).toThrow(/pasta do prompt-hub/);
  });
});
