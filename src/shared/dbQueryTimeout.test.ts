import { describe, expect, it } from 'vitest';
import { describeSeconds, queryTimeoutMs, queryTimeoutSeconds } from './dbQueryTimeout';

describe('limite de tempo da conexão', () => {
  it('sem valor, ou com valor que não serve, usa 60 segundos', () => {
    for (const value of [undefined, null, 0, -5, NaN, 'abc'] as any[]) {
      expect(queryTimeoutSeconds({ queryTimeoutSeconds: value })).toBe(60);
    }
  });
  it('mantém o valor dentro de 10 segundos a 30 minutos', () => {
    expect(queryTimeoutSeconds({ queryTimeoutSeconds: 300 })).toBe(300);
    expect(queryTimeoutSeconds({ queryTimeoutSeconds: 1 })).toBe(10);
    expect(queryTimeoutSeconds({ queryTimeoutSeconds: 999_999 })).toBe(1800);
    expect(queryTimeoutMs({ queryTimeoutSeconds: 300 })).toBe(300_000);
  });
  it('descreve em minutos quando é redondo', () => {
    expect([60, 90, 120, 300].map(describeSeconds)).toEqual(['60 segundos', '90 segundos', '2 minutos', '5 minutos']);
  });
});
