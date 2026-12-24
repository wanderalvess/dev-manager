import { describe, expect, it } from 'vitest';
import { parseLogLineCount } from './karafLogLines';

describe('parseLogLineCount', () => {
  it('aceita o número digitado', () => {
    expect(parseLogLineCount(' 500 ', 200)).toBe(500);
    expect(parseLogLineCount('12.9', 200)).toBe(12);
  });

  it('segura nos limites', () => {
    expect(parseLogLineCount('0', 200)).toBe(1);
    expect(parseLogLineCount('99999', 200)).toBe(5000);
  });

  it('vazio ou inválido mantém o valor em uso', () => {
    expect(parseLogLineCount('', 300)).toBe(300);
    expect(parseLogLineCount('abc', 300)).toBe(300);
  });
});
