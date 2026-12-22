import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkChangelog, releaseChangelog } from './changelog';

const { extractVersionChangelog } = createRequire(import.meta.url)('./generate-release-notes.cjs');
const CHANGELOG = '# Changelog\n\n## [1.0.0] - 2026-01-01\n### Adicionado\n- Antigo\n';
let root: string;

const read = (path: string) => readFileSync(join(root, path), 'utf8');
const write = (path: string, content: string) => writeFileSync(join(root, path), content);

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'changelog-'));
  mkdirSync(join(root, 'changelog'));
  write('package.json', '{"version":"1.1.0"}');
  write('CHANGELOG.md', CHANGELOG);
  write('changelog/README.md', 'Texto livre, fora do formato.');
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('changelog release', () => {
  it('cria a versão, apaga os arquivos e mantém o README', () => {
    write('changelog/a.md', '### Corrigido\n- **Rollback**: fica na tela\n');
    write('changelog/b.md', '### Adicionado\n- Novo\n');
    const result = releaseChangelog(root, '2026-12-22');
    expect(result.ok).toBe(true);
    expect(readdirSync(join(root, 'changelog'))).toEqual(['README.md']);
    expect(extractVersionChangelog(read('CHANGELOG.md'), '1.1.0')).toMatchObject({
      date: '2026-12-22',
      body: '### Adicionado\n- Novo\n\n### Corrigido\n- **Rollback**: fica na tela'
    });
  });

  it.each([
    ['formato errado', 'ruim.md', 'sem subseção'],
    ['extensão errada', 'ruim.txt', '### Corrigido\n- x']
  ])('com %s não altera nada', (_caso, name, content) => {
    write('changelog/bom.md', '### Corrigido\n- x\n');
    write(`changelog/${name}`, content);
    const result = releaseChangelog(root, '2026-12-22');
    expect(result.ok).toBe(false);
    expect(result.lines.join('\n')).toContain(`changelog/${name}`);
    expect(read('CHANGELOG.md')).toBe(CHANGELOG);
    expect(existsSync(join(root, 'changelog/bom.md'))).toBe(true);
  });
});

describe('changelog check', () => {
  it('aceita a pasta sem novidades, ou sem pasta', () => {
    expect(checkChangelog(root).ok).toBe(true);
    rmSync(join(root, 'changelog'), { recursive: true });
    expect(checkChangelog(root).ok).toBe(true);
  });

  it('aponta todos os arquivos com problema', () => {
    write('changelog/a.md', '### Outro\n- x');
    write('changelog/b.md', '');
    const { ok, lines } = checkChangelog(root);
    expect(ok).toBe(false);
    expect(lines.join('\n')).toMatch(/changelog\/a\.md:1[\s\S]*changelog\/b\.md: arquivo vazio/);
  });
});
