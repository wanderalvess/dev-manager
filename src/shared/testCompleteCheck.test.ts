import { describe, expect, it } from 'vitest';
import { cellOf, checkSql, compareCheck, isFirebird, pickExpected } from './testCompleteCheck';
import type { TestCompleteTable } from './testCompleteStepTypes';
import { markUnknown } from './testCompleteUnknown';

const sql = `SELECT TOTAL FROM NOTA WHERE CAIXA = ${markUnknown('Caixa')}`;
const table = (sheet: string, columns: string[], rows: string[][]): TestCompleteTable => ({ file: 'a.xls', sheet, columns, rows, problem: null });

describe('checkSql', () => {
  it('preenche o valor informado e diz qual falta', () => {
    expect(checkSql(sql, new Map([['caixa', '17']]))).toEqual({ sql: 'SELECT TOTAL FROM NOTA WHERE CAIXA = 17', error: null });
    expect(checkSql(sql, new Map()).error).toBe('Falta informar: caixa.');
  });

  it.each(["1; DELETE FROM NOTA", "1' OR '1'='1", '1 -- ', '1) UNION (SELECT 2'])('recusa o valor %s', (value) => {
    expect(checkSql(sql, new Map([['caixa', value]])).sql).toBeNull();
  });

  it.each([
    'UPDATE NOTA SET TOTAL = 0',
    'DELETE FROM NOTA',
    'INSERT INTO NOTA VALUES (1)',
    'SELECT * INTO COPIA FROM NOTA',
    'SELECT * FROM NOTA FOR UPDATE',
    'SELECT 1 FROM DUAL; DELETE FROM NOTA',
    'WITH x AS (SELECT 1) DELETE FROM NOTA',
    'EXPLAIN ANALYZE DELETE FROM NOTA',
    'BEGIN DELETE FROM NOTA; END;'
  ])('não roda %s', (command) => {
    expect(checkSql(command, new Map()).sql).toBeNull();
  });

  it('um INTO dentro de um texto não impede a consulta', () => {
    expect(checkSql("SELECT * FROM NOTA WHERE OBS = 'IR INTO'", new Map()).error).toBeNull();
  });
});

describe('comparação', () => {
  const expected = table('Venda', ['ID', 'TOTAL', 'DATA'], [['1', '597,94', '05/03/2026']]);

  it('compara só as colunas que a automação confere, com número e data no formato das planilhas', () => {
    const data = new Date(2026, 2, 5).toISOString();
    const result = compareCheck(expected, new Map(), ['total', 'data', 'EXTRA'], [{ total: 597.94, data, EXTRA: 'x' }]);
    expect(result).toMatchObject({ passed: true, columns: ['TOTAL', 'DATA'], source: 'a.xls, aba Venda' });
    expect(result.rows[0].map((c) => c.got)).toEqual(['597.94', '05/03/2026']);
  });

  it('mostra o que difere e o que não veio', () => {
    const result = compareCheck(expected, new Map(), ['TOTAL'], [{ TOTAL: 10 }]);
    expect(result.passed).toBe(false);
    expect(result.rows[0]).toEqual([
      { expected: '597,94', got: '10', ok: false },
      { expected: '05/03/2026', got: null, ok: false }
    ]);
  });

  it('escolhe a aba com mais colunas em comum com o resultado', () => {
    const other = table('Itens', ['CODPROD', 'QT'], [['1', '2']]);
    expect(pickExpected([expected, other], ['CODPROD', 'QT'], 0)?.sheet).toBe('Itens');
    expect(pickExpected([{ ...expected, problem: 'corrompido' }], ['TOTAL'], 0)).toBeNull();
  });

  it('nulo vira vazio, e banco Firebird é reconhecido pelo arquivo', () => {
    expect(cellOf(null)).toBe('');
    expect(isFirebird('C:\\Dados\\CAIXA.GDB')).toBe(true);
    expect(isFirebird('BASE_TESTE')).toBe(false);
  });
});
