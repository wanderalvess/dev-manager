import { describe, expect, it } from 'vitest';
import type { GitProjectInfo } from '../../../../../shared/types';
import { automationSuggestions, changesLabel, resumeRepos } from './startEmptyUtils';

const makeProject = (name: string, uncommittedCount?: number): GitProjectInfo => ({
  name,
  path: `/repos/${name}`,
  currentBranch: 'main',
  branches: ['main'],
  isAzure: false,
  uncommittedCount
});

describe('resumeRepos', () => {
  it('lista só os repositórios com alterações, do mais mexido para o menos', () => {
    const repos = resumeRepos([makeProject('a', 1), makeProject('b', 0), makeProject('c', 7)], null);
    expect(repos.map((r) => `${r.name}:${r.changes}`)).toEqual(['c:7', 'a:1']);
  });

  it('prefere a contagem sob demanda à que veio com o projeto', () => {
    const repos = resumeRepos([makeProject('a', 0), makeProject('b', 5)], { '/repos/a': 3, '/repos/b': 0 });
    expect(repos.map((r) => r.name)).toEqual(['a']);
  });

  it('respeita o limite e aguenta lista ausente', () => {
    expect(resumeRepos([makeProject('a', 1), makeProject('b', 2), makeProject('c', 3), makeProject('d', 4)], null)).toHaveLength(3);
    expect(resumeRepos(null, null)).toEqual([]);
  });
});

describe('changesLabel', () => {
  it('concorda em número', () => {
    expect(changesLabel(1)).toBe('1 alteração');
    expect(changesLabel(4)).toBe('4 alterações');
  });
});

describe('automationSuggestions', () => {
  it('traz o tempo manual padrão de cada automação', () => {
    const items = automationSuggestions([]);
    expect(items.map((i) => i.tab)).toEqual(['env', 'deploy', 'database']);
    expect(items.every((i) => i.minutes > 0)).toBe(true);
  });

  it('deixa de fora os módulos desligados', () => {
    expect(automationSuggestions(['deploy']).map((i) => i.tab)).toEqual(['env', 'database']);
  });
});
