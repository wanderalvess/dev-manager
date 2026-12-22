import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFromSource, readLocalDocument } from './readIndexedDocument';

vi.mock('./textExtractors', () => ({
  extractPdfText: vi.fn(async () => 'texto do pdf'),
  extractDocxText: vi.fn(async () => 'texto do word')
}));

describe('readLocalDocument', () => {
  let base: string;
  const write = (rel: string, text = 'conteúdo') => {
    const full = path.join(base, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, text);
    return full;
  };

  beforeEach(() => {
    base = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-docs-'));
  });
  afterEach(() => fs.rmSync(base, { recursive: true, force: true }));

  it('lê texto e extrai o texto de PDF e Word', async () => {
    const dirs = [path.join(base, 'docs')];
    expect(await readLocalDocument(write('docs/a.md', '# Guia'), dirs)).toBe('# Guia');
    expect(await readLocalDocument(write('docs/b.pdf'), dirs)).toBe('texto do pdf');
    expect(await readLocalDocument(write('docs/c.docx'), dirs)).toBe('texto do word');
  });

  it('aceita a pasta configurada com barras normais', async () => {
    const file = write('docs/a.md');
    expect(await readLocalDocument(file, [path.join(base, 'docs').replace(/\\/g, '/')])).toBe('conteúdo');
  });

  it('recusa pasta vizinha de nome parecido, subida de pasta, outro tipo de arquivo e arquivo apagado', async () => {
    const dirs = [path.join(base, 'docs')];
    expect(await readLocalDocument(write('docs-privado/x.md'), dirs)).toBeNull();
    expect(await readLocalDocument([path.join(base, 'docs'), '..', 'docs-privado', 'x.md'].join(path.sep), dirs)).toBeNull();
    expect(await readLocalDocument(write('docs/.env'), dirs)).toBeNull();
    expect(await readLocalDocument(path.join(base, 'docs', 'sumiu.md'), dirs)).toBeNull();
  });
});

describe('readFromSource', () => {
  const entry = { id: '123', title: 'Página', mtimeMs: 0 };
  const source = { id: 'confluence:x', label: 'Confluence', listEntries: async () => [], readContent: async () => '# Página' };

  it('lê pela fonte que indexou e devolve null quando ela saiu das configurações', async () => {
    expect(await readFromSource([source], 'confluence:x', entry)).toBe('# Página');
    expect(await readFromSource([source], 'jira:y', entry)).toBeNull();
  });
});
