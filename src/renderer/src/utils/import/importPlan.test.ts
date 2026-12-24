import { describe, expect, it } from 'vitest';
import type { RecordColumn } from '../recordForm';
import { autoTargets, buildImportPlan, columnsOutside, convertCell, detectDecimal, plainNumber, withTarget } from './importPlan';

const col = (name: string, type: string, extra: Partial<RecordColumn> = {}): RecordColumn => ({ name, type, nullable: true, ...extra });
const COLUMNS = [
  col('CODPROD', 'NUMBER(6)', { nullable: false }),
  col('DESCRICAO', 'VARCHAR2(10)', { comment: 'Nome do Produto' }),
  col('PRECO', 'NUMBER(10,2)'),
  col('DTCAD', 'DATE', { nullable: false }),
  col('FOTO', 'BLOB')
];
const ctx = { dialect: 'oracle' as const, convertIsoDates: true };
const convert = (cell: string | number | null, type: string, decimal: ',' | '.' = ',') => convertCell(cell, col('X', type), decimal);

describe('autoTargets', () => {
  it('nome sem diferenciar acento, espaço e maiúscula; depois o comentário', () => {
    expect(autoTargets(['Cod Prod', 'nome do produto', 'Preço', 'x'], COLUMNS, true)).toEqual(['CODPROD', 'DESCRICAO', 'PRECO', null]);
  });
  it('coluna repetida no arquivo só liga uma vez, e binária não entra', () => {
    expect(autoTargets(['PRECO', 'Preço', 'FOTO'], COLUMNS, true)).toEqual(['PRECO', null, null]);
  });
  it('sem cabeçalho vale a ordem', () => {
    expect(autoTargets(['Coluna 1', 'Coluna 2'], COLUMNS, false)).toEqual(['CODPROD', 'DESCRICAO']);
  });
  it('trocar o destino tira a coluna de quem a tinha', () => {
    expect(withTarget(['A', 'B', null], 2, 'A')).toEqual([null, 'B', 'A']);
    expect(withTarget(['A', null, null], 0, null)).toEqual([null, null, null]);
  });
});

describe('convertCell', () => {
  it('número com vírgula, milhar e moeda', () => {
    expect(convert('1.234,56', 'NUMBER(10,2)')).toEqual({ value: '1234.56' });
    expect(convert(' R$ 10,50 ', 'NUMBER')).toEqual({ value: '10.50' });
    expect(convert('1,234.5', 'numeric(10,2)', '.')).toEqual({ value: '1234.5' });
    expect(convert('1.234', 'NUMBER')).toEqual({ value: '1234' });
    expect(convert('1.234', 'NUMBER', '.')).toEqual({ value: '1.234' });
    expect(convert(1e-7, 'NUMBER')).toEqual({ value: '0.0000001' });
  });
  it('explica o número que não serve', () => {
    expect(convert('10.5', 'NUMBER')).toEqual({ problem: 'Usa "." como decimal, e o arquivo está como ","' });
    expect(convert('7,89E+12', 'NUMBER')).toHaveProperty('problem', expect.stringContaining('científica'));
    expect(convert('abc', 'NUMBER')).toEqual({ problem: 'Não é um número' });
  });
  it('data em português, ISO e com hora', () => {
    expect(convert('24/12/2026', 'DATE')).toEqual({ value: '2026-12-24 00:00:00' });
    expect(convert('2026-12-24 10:30:00', 'TIMESTAMP(6)')).toEqual({ value: '2026-12-24 10:30:00' });
    expect(convert('31/02/2026', 'DATE')).toHaveProperty('problem');
    expect(convert(46380, 'DATE')).toHaveProperty('problem', expect.stringContaining('formate a coluna'));
  });
  it('texto entra como está, mesmo parecendo fórmula ou SQL', () => {
    expect(convert('=1+1', 'VARCHAR2(100)')).toEqual({ value: '=1+1' });
    expect(convert("'); DROP TABLE X; --", 'VARCHAR2(100)')).toEqual({ value: "'); DROP TABLE X; --" });
    expect(convert(7891234567895, 'VARCHAR2(14)')).toEqual({ value: '7891234567895' });
    expect(convert('=texto comprido', 'VARCHAR2(5)')).toEqual({ problem: '15 caracteres; cabem 5' });
  });
  it('sim e não, e vazio como NULL', () => {
    expect(convert('Não', 'boolean')).toEqual({ value: 'false' });
    expect(convert('VERDADEIRO', 'boolean')).toEqual({ value: 'true' });
    for (const type of ['NUMBER', 'DATE', 'VARCHAR2(5)']) expect(convert('', type)).toEqual({ value: null });
    expect(convert('  ', 'NUMBER')).toEqual({ value: null });
  });
});

describe('detectDecimal', () => {
  const rows = (...cells: string[]) => [{ line: 1, cells }];
  it('pela evidência e, sem ela, pelo separador do arquivo', () => {
    expect(detectDecimal(rows('10,5', '1.234'), ',')).toBe(',');
    expect(detectDecimal(rows('10.5', '7'), ';')).toBe('.');
    expect(detectDecimal(rows('1.234'), ';')).toBe(',');
    expect(detectDecimal(rows('abc'), ';')).toBe(',');
    expect(detectDecimal(rows('abc'), ',')).toBe('.');
  });
});

describe('plainNumber', () => {
  it('tira a notação científica', () => {
    expect([1.5e-7, 1.234e21, -2e-7, 1e22, 10.5].map(plainNumber)).toEqual(['0.00000015', '1234000000000000000000', '-0.0000002', '10000000000000000000000', '10.5']);
  });
});

describe('buildImportPlan', () => {
  const table = {
    headers: ['cod', 'preco', 'lixo'],
    rows: [
      { line: 2, cells: ['1', '10,555', 'x'] },
      { line: 5, cells: ['dois', '3'] }
    ]
  };
  const plan = buildImportPlan({ table, targets: ['CODPROD', 'PRECO', null], fixed: { DTCAD: '=SYSDATE', PRECO: '9' }, columns: COLUMNS, decimal: ',', ctx });

  it('linhas, valor fixo e problemas com a linha do arquivo', () => {
    expect(plan.columns).toEqual([
      { name: 'CODPROD', type: 'NUMBER(6)' },
      { name: 'PRECO', type: 'NUMBER(10,2)' },
      { name: 'DTCAD', type: 'DATE', expression: 'SYSDATE' }
    ]);
    expect(plan.rows[0]).toEqual({ line: 2, values: ['1', '10.555'] });
    expect(plan.problems).toEqual([{ line: 5, column: 'CODPROD', value: 'dois', message: 'Não é um número' }]);
    expect(plan.problemCount).toBe(1);
  });
  it('avisa do arredondamento', () => {
    expect(plan.rounded).toEqual(['PRECO']);
  });
  it('lista as obrigatórias de fora primeiro', () => {
    expect(columnsOutside(COLUMNS, ['CODPROD']).map((c) => c.name)).toEqual(['DTCAD', 'DESCRICAO', 'PRECO']);
  });
});
