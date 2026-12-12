import { describe, expect, it } from 'vitest';
import { buildLocalSearchMessage, scopeSource, trimSnippet } from './useKbChat';
import type { DocSearchResult } from '../../../../shared/types';

describe('trimSnippet', () => {
  it('mantém o texto curto inteiro e preserva as quebras de linha', () => {
    const text = '| Campo | Tipo |\n| --- | --- |\n| produto | int |';
    expect(trimSnippet(text)).toEqual({ snippet: text, truncated: false });
  });

  it('corta no fim de uma linha para não quebrar tabelas ao meio', () => {
    const row = '| campo | tipo | obrigatório |';
    const text = Array.from({ length: 40 }, () => row).join('\n');
    const { snippet, truncated } = trimSnippet(text, 100);
    expect(truncated).toBe(true);
    expect(snippet.length).toBeLessThanOrEqual(100);
    expect(snippet.split('\n').every((line) => line === row)).toBe(true);
  });

  it('sem quebras de linha, corta no limite', () => {
    const { snippet, truncated } = trimSnippet('a'.repeat(50), 20);
    expect(truncated).toBe(true);
    expect(snippet).toBe('a'.repeat(20));
  });
});

describe('scopeSource', () => {
  it('só código e só TDN filtram a base; os demais não', () => {
    expect(scopeSource('code')).toBe('code');
    expect(scopeSource('tdn')).toBe('tdn');
    expect(scopeSource('shared')).toBeUndefined();
    expect(scopeSource('mine')).toBeUndefined();
  });
});

describe('buildLocalSearchMessage', () => {
  const result = (entryId: string, text: string): DocSearchResult =>
    ({ score: 0.9, chunk: { id: `${entryId}#${text}`, entryId, entryTitle: entryId.split('/').pop(), text } }) as unknown as DocSearchResult;

  it('avisa quando nada foi encontrado', () => {
    const m = buildLocalSearchMessage(2, 'preço', []);
    expect(m.content).toContain('Não encontrei "preço"');
    expect(m.search).toBe(true);
  });

  it('lista cada arquivo uma vez só, mesmo com vários trechos', () => {
    const m = buildLocalSearchMessage(2, 'preço', [result('/d/a.md', 'um'), result('/d/a.md', 'dois'), result('/d/b.md', 'três')]);
    expect(m.localSources).toEqual([
      { title: 'a.md', path: '/d/a.md' },
      { title: 'b.md', path: '/d/b.md' }
    ]);
    expect(m.content).toContain('três');
  });

  it('prefixa o aviso quando informado', () => {
    expect(buildLocalSearchMessage(2, 'x', [result('/d/a.md', 'um')], '> aviso').content.startsWith('> aviso')).toBe(true);
  });
});
