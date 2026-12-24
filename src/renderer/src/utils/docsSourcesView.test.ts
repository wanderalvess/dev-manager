import { describe, expect, it } from 'vitest';
import type { DocFileInfo } from '../../../shared/types';
import { buildSourceRows, formatAgo } from './docsSourcesView';

const file = (id: string, sourceLabel: string): DocFileInfo => ({ id, title: id, sourceLabel, chunkCount: 1 });

describe('buildSourceRows', () => {
  const base = { docFolders: [], indexProjectsDocs: false, confluenceSources: [], jiraSources: [], files: [] as DocFileInfo[] };

  it('conta arquivos por fonte configurada e joga o resto em Projetos Git', () => {
    const rows = buildSourceRows({
      ...base,
      docFolders: [{ path: 'C:\\specs', label: 'specs' }],
      confluenceSources: [{ id: 'c1', name: 'ESP Ágil', baseUrl: 'https://x', spaceKey: 'ESP', authToken: '', enabled: true }],
      indexProjectsDocs: true,
      files: [file('1', 'specs'), file('2', 'specs'), file('3', 'ESP Ágil'), file('4', 'api-preco'), file('5', 'api-pedidos')]
    });
    const by = Object.fromEntries(rows.map((r) => [r.kind, r]));
    expect(by.folder.indexedFiles).toBe(2);
    expect(by.confluence).toMatchObject({ indexedFiles: 1, detail: 'https://x · espaço ESP' });
    expect(by.git).toMatchObject({ indexedFiles: 2, enabled: true });
    expect(by.git.detail).toContain('2 projeto(s)');
  });

  it('Git desligado aparece como desligado', () => {
    const git = buildSourceRows(base).find((r) => r.kind === 'git')!;
    expect(git).toMatchObject({ enabled: false, indexedFiles: 0, detail: 'ligue em Gerenciar fontes' });
  });

  it('com Git desligado, documento de fonte removida não conta como projeto Git', () => {
    const git = buildSourceRows({ ...base, files: [file('1', 'pasta removida')] }).find((r) => r.kind === 'git')!;
    expect(git).toMatchObject({ enabled: false, indexedFiles: 0 });
  });

  it('Jira usa o projeto como rótulo quando o nome está vazio', () => {
    const rows = buildSourceRows({
      ...base,
      jiraSources: [{ id: 'j', name: '', baseUrl: 'https://j', projectKey: 'DEV', authToken: '', enabled: false }],
      files: [file('1', 'DEV')]
    });
    expect(rows.find((r) => r.kind === 'jira')).toMatchObject({ indexedFiles: 1, enabled: false });
  });
});

describe('formatAgo', () => {
  const now = Date.parse('2026-12-09T12:00:00Z');
  it('formata minutos, horas e dias', () => {
    expect(formatAgo('2026-12-09T11:57:00Z', now)).toBe('há 3 min');
    expect(formatAgo('2026-12-09T09:00:00Z', now)).toBe('há 3 h');
    expect(formatAgo('2026-12-08T12:00:00Z', now)).toBe('há 1 dia');
    expect(formatAgo(undefined, now)).toBe('');
    expect(formatAgo('lixo', now)).toBe('');
  });
});
