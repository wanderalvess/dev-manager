import { describe, expect, it } from 'vitest';
import { MAX_SUMMARY_CELLS, MAX_SUM_COLUMNS, boundsOf, containsCell, extendRange, isMultiple, summarizeSelection, type GridRange } from './gridSelection';

const range = (r1: number, c1: number, r2: number, c2: number, mode: GridRange['mode'] = 'cells'): GridRange => ({
  anchor: { row: r1, col: c1 },
  focus: { row: r2, col: c2 },
  mode
});

describe('limites da seleção', () => {
  it('vale em qualquer direção do arraste', () => {
    expect(boundsOf(range(5, 3, 2, 1), 10, 6)).toEqual({ top: 2, bottom: 5, left: 1, right: 3 });
  });

  it('número da linha pega todas as colunas; coluna pega todas as linhas', () => {
    expect(boundsOf(range(2, -1, 4, -1, 'rows'), 10, 6)).toEqual({ top: 2, bottom: 4, left: 0, right: 5 });
    expect(boundsOf(range(0, 2, 0, 2, 'columns'), 10, 6)).toEqual({ top: 0, bottom: 9, left: 2, right: 2 });
  });

  it('uma célula só não conta como seleção de várias', () => {
    expect(isMultiple(boundsOf(range(1, 1, 1, 1), 10, 6))).toBe(false);
    expect(isMultiple(boundsOf(range(1, 1, 1, 2), 10, 6))).toBe(true);
    expect(containsCell(null, 0, 0)).toBe(false);
    expect(containsCell({ top: 1, bottom: 2, left: 1, right: 1 }, 2, 1)).toBe(true);
    expect(containsCell({ top: 1, bottom: 2, left: 1, right: 1 }, 2, 2)).toBe(false);
  });

  it('Shift+seta anda uma célula e para na borda', () => {
    expect(extendRange(range(0, 0, 0, 0), 'ArrowDown', 2, 2)?.focus).toEqual({ row: 1, col: 0 });
    expect(extendRange(range(0, 0, 1, 1), 'ArrowDown', 2, 2)?.focus).toEqual({ row: 1, col: 1 });
    expect(extendRange(range(0, 0, 0, 0), 'ArrowLeft', 2, 2)?.focus).toEqual({ row: 0, col: 0 });
    expect(extendRange(range(0, 0, 0, 0), 'Enter', 2, 2)).toBeNull();
  });
});

describe('resumo da seleção', () => {
  const isNumeric = (c: string) => c === 'V';

  it('soma centavos sem erro de ponto flutuante', () => {
    const { numbers, filled } = summarizeSelection([{ V: 0.1 }, { V: 0.2 }, { V: null }], ['V'], isNumeric);
    expect(filled).toBe(2);
    expect(numbers).toEqual([{ column: 'V', sum: '0,30', average: '0,15', min: '0,10', max: '0,20' }]);
  });

  it('aceita número que chega como texto (NUMERIC do PostgreSQL), negativo e grande', () => {
    const { numbers } = summarizeSelection([{ V: '12345678901234567.89' }, { V: '-0.89' }], ['V'], isNumeric);
    expect(numbers[0].sum).toBe('12.345.678.901.234.567');
    expect(summarizeSelection([{ V: -1000.5 }, { V: 0.25 }], ['V'], isNumeric).numbers[0].sum).toBe('-1.000,25');
  });

  it('ignora colunas de texto na soma, mas conta as células preenchidas', () => {
    const summary = summarizeSelection([{ V: 1, T: '5' }, { V: 2, T: '' }], ['V', 'T'], isNumeric);
    expect(summary).toMatchObject({ rows: 2, columns: 2, filled: 3 });
    expect(summary.numbers.map((n) => n.sum)).toEqual(['3']);
    expect(summarizeSelection([{ T: 'a' }], ['T'], isNumeric).numbers).toEqual([]);
  });

  it('soma cada coluna em separado, e avisa quando são muitas', () => {
    const rows = [{ COD: 100, VL: 1.5 }, { COD: 101, VL: 2 }];
    expect(summarizeSelection(rows, ['COD', 'VL'], () => true).numbers.map((n) => [n.column, n.sum])).toEqual([['COD', '201'], ['VL', '3,50']]);
    const many = Array.from({ length: MAX_SUM_COLUMNS + 1 }, (_, i) => `C${i}`);
    expect(summarizeSelection([Object.fromEntries(many.map((c) => [c, 1]))], many, () => true)).toMatchObject({ numbers: [], hasTooManyNumbers: true, filled: 5 });
  });

  it('notação científica cai na soma comum', () => {
    expect(summarizeSelection([{ V: 1e21 }, { V: 1 }], ['V'], isNumeric).numbers[0].sum).toBe('1.000.000.000.000.000.000.000');
  });

  it('seleção enorme só informa o tamanho', () => {
    const rows = Array.from({ length: MAX_SUMMARY_CELLS + 1 }, () => ({ V: 1 }));
    expect(summarizeSelection(rows, ['V'], isNumeric)).toEqual({ rows: MAX_SUMMARY_CELLS + 1, columns: 1, numbers: [] });
  });
});
