import { describe, it, expect } from 'vitest';
import { pushHistory, stepHistory } from './consoleHistory';

describe('consoleHistory', () => {
  it('não repete o último, ignora vazio e limita', () => {
    expect(pushHistory(['ls'], 'ls')).toEqual(['ls']);
    expect(pushHistory(['ls'], '  ')).toEqual(['ls']);
    expect(pushHistory(['a', 'b'], 'c', 2)).toEqual(['b', 'c']);
  });

  it('↑ vai ao mais recente e para no mais antigo; ↓ volta à linha nova', () => {
    const h = ['a', 'b', 'c'];
    let s = stepHistory(h, -1, -1);
    expect(s).toEqual({ index: 2, value: 'c' });
    s = stepHistory(h, s.index, -1);
    s = stepHistory(h, s.index, -1);
    s = stepHistory(h, s.index, -1);
    expect(s).toEqual({ index: 0, value: 'a' });
    s = stepHistory(h, 2, 1);
    expect(s).toEqual({ index: -1, value: '' });
    expect(stepHistory([], -1, -1)).toEqual({ index: -1, value: '' });
  });
});
