import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { findOpenWiki, isOpenWikiFolder } from './openWikiFolder';

let tmp: string;

const write = (file: string, text: string) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, 'utf-8');
};

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'openwiki-'));
});

afterEach(() => {
  fs.rmSync(tmp, { recursive: true, force: true });
});

describe('findOpenWiki', () => {
  it('acha <projeto>/openwiki e conta só as páginas de documentação', () => {
    const repo = path.join(tmp, 'repo');
    const wiki = path.join(repo, 'openwiki');
    write(path.join(wiki, 'index.md'), '# Índice');
    write(path.join(wiki, 'quickstart.md'), '# Início');
    write(path.join(wiki, 'sub', 'a.md'), '# A');
    write(path.join(wiki, 'log.md'), '# Log');
    write(path.join(wiki, 'INSTRUCTIONS.md'), '# Pedido');
    write(path.join(wiki, '.claims', 'x.md'), 'claim');
    write(path.join(wiki, '.page-manifest.json'), '{}');
    const updated = new Date('2026-12-10T12:00:00Z');
    write(path.join(wiki, '.last-update.json'), '{}');
    fs.utimesSync(path.join(wiki, '.last-update.json'), updated, updated);

    const info = findOpenWiki(repo);
    expect(info).toEqual({ path: wiki, pages: 3, updatedAt: updated.toISOString() });
  });

  it('aceita o caminho da própria pasta openwiki e usa a data do index.md sem .last-update.json', () => {
    const wiki = path.join(tmp, 'repo', 'openwiki');
    write(path.join(wiki, 'index.md'), '# Índice');
    const info = findOpenWiki(wiki);
    expect(info?.path).toBe(wiki);
    expect(info?.pages).toBe(1);
    expect(info?.updatedAt).toBe(fs.statSync(path.join(wiki, 'index.md')).mtime.toISOString());
  });

  it('devolve null sem a pasta ou sem o index.md', () => {
    expect(findOpenWiki(path.join(tmp, 'nao-existe'))).toBeNull();
    write(path.join(tmp, 'repo', 'openwiki', 'quickstart.md'), '# Início');
    expect(findOpenWiki(path.join(tmp, 'repo'))).toBeNull();
    expect(isOpenWikiFolder(path.join(tmp, 'repo', 'openwiki'))).toBe(false);
  });
});
