import { describe, expect, it } from 'vitest';
import type { DbCompareResult } from '../../../shared/databaseCompareTypes';
import { buildCompareCsv, buildCompareView, compareText, filterEntries } from './compareView';

const result: DbCompareResult = {
  success: true, executionTimeMs: 1, onlyInSource: [], onlyInTarget: [], skipped: [],
  columns: [{ name: 'NOME', type: 'VARCHAR2(40)' }, { name: 'VALOR', type: 'VARCHAR2(100)' }, { name: 'DTALTERACAO', type: 'DATE' }],
  keyColumns: ['NOME'], matchColumns: ['NOME'], equal: 5,
  different: [
    { key: ['A'], changes: [{ column: 'VALOR', source: 'S', target: 'N' }, { column: 'DTALTERACAO', source: 'x', target: null }] },
    { key: ['B'], changes: [{ column: 'DTALTERACAO', source: 'x', target: 'y' }] }
  ],
  onlySource: [{ NOME: 'C', VALOR: 'S' }], onlyTarget: [{ NOME: 'D' }]
};

describe('buildCompareView', () => {
  it('coluna ignorada refaz os números, e a linha que só mudava nela conta como igual', () => {
    const all = buildCompareView(result, new Set());
    expect(all.counts).toEqual({ different: 2, onlySource: 1, onlyTarget: 1, equal: 5 });
    expect(all.changedColumns).toEqual([{ column: 'DTALTERACAO', rows: 2, ignored: false }, { column: 'VALOR', rows: 1, ignored: false }]);

    const view = buildCompareView(result, new Set(['DTALTERACAO']));
    expect(view.counts).toEqual({ different: 1, onlySource: 1, onlyTarget: 1, equal: 6 });
    expect(view.entries[0].changes).toEqual([{ column: 'VALOR', source: 'S', target: 'N' }]);
    expect(view.changedColumns[0]).toEqual({ column: 'DTALTERACAO', rows: 2, ignored: true });
  });

  it('a mesma chave em situações diferentes não divide o mesmo id', () => {
    const { entries } = buildCompareView({ ...result, onlyTarget: [{ NOME: 'A' }] }, new Set());
    expect(new Set(entries.map((e) => e.id)).size).toBe(entries.length);
  });
});

describe('filterEntries', () => {
  const { entries } = buildCompareView(result, new Set());
  const keys = (kinds: Parameters<typeof filterEntries>[1], search = '') => filterEntries(entries, kinds, search, true).map((e) => e.key[0]);

  it('filtra pela situação e procura em chave, coluna e valor', () => {
    expect(keys(new Set())).toEqual(['A', 'B', 'C', 'D']);
    expect(keys(new Set(['onlySource', 'onlyTarget']))).toEqual(['C', 'D']);
    expect(keys(new Set(), 'valor')).toEqual(['A']);
    expect(keys(new Set(), 'd')).toEqual(['A', 'B', 'D']);
    expect(keys(new Set(), 'null')).toEqual(['A']);
  });
});

describe('texto e CSV', () => {
  it('vazio e nulo aparecem diferentes na tela', () => {
    expect(compareText(null, true)).toBe('[NULL]');
    expect(compareText('', true)).toBe('(vazio)');
    expect(compareText(0, true)).toBe('0');
  });

  it('CSV tem uma linha por coluna que mudou e uma por linha que falta', () => {
    const csv = buildCompareCsv(buildCompareView(result, new Set(['DTALTERACAO'])).entries, ['NOME'], true);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.slice(1).trim().split(/\r?\n/)).toEqual([
      'Situação;Chave NOME;Coluna;Valor na origem;Valor no destino', '"Diferente";"A";"VALOR";"S";"N"', '"Só na origem";"C";"";"";""', '"Só no destino";"D";"";"";""'
    ]);
  });
});
