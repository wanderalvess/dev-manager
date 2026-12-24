import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readIgnoredColumns, readLastTarget, storeIgnoredColumns, storeLastTarget } from './comparePrefs';

const KEY = 'devManager:dbCompare';
let store: Record<string, string>;

beforeEach(() => {
  store = {};
  vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => void (store[k] = v) });
});

describe('preferências da comparação', () => {
  it('guarda as colunas ignoradas por tabela e o último destino por conexão', () => {
    storeIgnoredColumns('PCPRODUT', ['DTULTALTER']);
    storeLastTarget('c1', 'c2');
    expect(readIgnoredColumns('PCPRODUT')).toEqual(['DTULTALTER']);
    expect(readIgnoredColumns('PCCLIENT')).toEqual([]);
    expect(readLastTarget('c1')).toBe('c2');
    storeIgnoredColumns('PCPRODUT', []);
    expect(JSON.parse(store[KEY]).ignored).toEqual({});
    expect(readLastTarget('c1')).toBe('c2');
  });

  it('conteúdo estragado não derruba a tela', () => {
    for (const bad of ['{', 'null', '[]', '{"ignored":[],"targets":3}', '{"ignored":{"T":"x"},"targets":{"c1":1}}']) {
      store[KEY] = bad;
      expect(readIgnoredColumns('T')).toEqual([]);
      expect(readLastTarget('c1')).toBeNull();
    }
  });
});
