import { describe, expect, it } from 'vitest';
import { trimSnippet } from './useKbChat';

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
