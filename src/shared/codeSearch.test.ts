import { describe, expect, it } from 'vitest';
import { highlightParts, matchingLines } from './codeSearch';

const code = ['procedure x is', '  select * from PCPEDC;', '  select * from pcped;', '  -- vw_pcped$x', 'end;'].join('\n');

describe('busca no código', () => {
  it('sem palavra inteira, acha o texto em qualquer posição e sem diferenciar maiúsculas', () => {
    expect(matchingLines(code, { text: 'pcped', wholeWord: false }).map((l) => l.line)).toEqual([2, 3, 4]);
  });

  it('palavra inteira não casa com nome maior, nem por _ ou $', () => {
    expect(matchingLines(code, { text: 'PCPED', wholeWord: true })).toEqual([{ line: 3, text: '  select * from pcped;' }]);
  });

  it('sinais de expressão regular valem como texto', () => {
    expect(matchingLines('a := b(1) + [x]*2;\noutra', { text: 'b(1) + [x]*', wholeWord: false }).map((l) => l.line)).toEqual([1]);
    expect(matchingLines('valor - 1\nvalor', { text: '- 1', wholeWord: false })).toHaveLength(1);
  });

  it('numera a partir da linha informada', () => {
    expect(matchingLines('PCPEDC', { text: 'pcpedc', wholeWord: false }, 812)).toEqual([{ line: 812, text: 'PCPEDC' }]);
  });

  it('separa a linha em trechos para o destaque, sem perder nada', () => {
    const parts = highlightParts('  de pcped para PCPED;', { text: 'pcped', wholeWord: true });
    expect(parts.filter((p) => p.hit).map((p) => p.text)).toEqual(['pcped', 'PCPED']);
    expect(parts.map((p) => p.text).join('')).toBe('  de pcped para PCPED;');
    expect(highlightParts('nada', { text: 'x', wholeWord: false })).toEqual([{ text: 'nada', hit: false }]);
  });
});
