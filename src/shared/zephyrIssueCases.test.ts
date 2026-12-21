import { describe, expect, it } from 'vitest';
import { CYCLE_CASES_MAX } from './evidenceCaseSteps';
import { parseZephyrIssueCases, parseZephyrResultId } from './zephyrIssueCases';

describe('parseZephyrIssueCases', () => {
  it('lê a lista de objetos com chave e nome, em maiúsculas e sem repetir', () => {
    const body = [
      { key: 'win-t101', name: '  Pedido   com desconto ' },
      { key: 'WIN-T102' },
      { key: 'WIN-T101', name: 'repetido' }
    ];
    expect(parseZephyrIssueCases(body)).toEqual([
      { key: 'WIN-T101', name: 'Pedido com desconto' },
      { key: 'WIN-T102', name: 'WIN-T102' }
    ]);
  });

  it('aceita lista de chaves e objetos com testCaseKey', () => {
    expect(parseZephyrIssueCases(['WIN-T1', { testCaseKey: 'WIN-T2', name: 'B' }])).toEqual([
      { key: 'WIN-T1', name: 'WIN-T1' },
      { key: 'WIN-T2', name: 'B' }
    ]);
  });

  it('aceita a lista dentro de um envelope', () => {
    expect(parseZephyrIssueCases({ values: [{ key: 'WIN-T9', name: 'X' }] })).toEqual([{ key: 'WIN-T9', name: 'X' }]);
    expect(parseZephyrIssueCases({ testCases: ['WIN-T8'] })).toEqual([{ key: 'WIN-T8', name: 'WIN-T8' }]);
  });

  it('descarta o que não é chave de caso e respostas sem lista', () => {
    expect(parseZephyrIssueCases([{ key: 'WIN-1234' }, { key: 'WIN-C45' }, 7, null, { name: 'sem chave' }])).toEqual([]);
    expect(parseZephyrIssueCases(null)).toEqual([]);
    expect(parseZephyrIssueCases('texto')).toEqual([]);
    expect(parseZephyrIssueCases({ errorMessages: ['x'] })).toEqual([]);
  });

  it('respeita o teto de casos da importação', () => {
    const many = Array.from({ length: CYCLE_CASES_MAX + 20 }, (_, i) => ({ key: `WIN-T${i + 1}` }));
    expect(parseZephyrIssueCases(many)).toHaveLength(CYCLE_CASES_MAX);
  });
});

describe('parseZephyrResultId', () => {
  it('lê o id numérico, em texto ou dentro de uma lista', () => {
    expect(parseZephyrResultId({ id: 123 })).toBe(123);
    expect(parseZephyrResultId({ id: '456' })).toBe(456);
    expect(parseZephyrResultId([{ id: 7 }])).toBe(7);
  });

  it('devolve undefined quando não há id utilizável', () => {
    expect(parseZephyrResultId(null)).toBeUndefined();
    expect(parseZephyrResultId({})).toBeUndefined();
    expect(parseZephyrResultId({ id: 0 })).toBeUndefined();
    expect(parseZephyrResultId({ id: 'abc' })).toBeUndefined();
    expect(parseZephyrResultId({ id: 1.5 })).toBeUndefined();
    expect(parseZephyrResultId('123')).toBeUndefined();
  });
});
