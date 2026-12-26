import { describe, expect, it } from 'vitest';
import type { LiteralContext } from '../../../shared/sqlLiteral';
import { createGridFormat } from './gridCellText';
import { blockToExcel, blockToText, columnToInCondition } from './gridCopy';

const format = createGridFormat({}, true);
const oracle: LiteralContext = { dialect: 'oracle', convertIsoDates: true };

describe('copiar bloco', () => {
  const block = {
    columns: ['COD', 'VALOR', 'DT', 'OBS'],
    rows: [
      { COD: 1, VALOR: 12.5, DT: new Date(2026, 11, 25).toISOString(), OBS: null },
      { COD: 2, VALOR: 3, DT: null, OBS: 'linha 1\nlinha "2"' }
    ]
  };

  it('valores separados por tabulação, como aparecem na grade', () => {
    expect(blockToText(block, format)).toBe('1\t12.5\t25/12/2026\t\r\n2\t3\t\t"linha 1\nlinha ""2"""');
  });

  it('para o Excel: cabeçalho e vírgula só nas colunas numéricas', () => {
    const text = blockToExcel({ columns: ['VALOR', 'VERSAO'], rows: [{ VALOR: 12.5, VERSAO: '1.5' }] }, format, (c) => c === 'VALOR');
    expect(text).toBe('VALOR\tVERSAO\r\n12,5\t1.5');
  });
});

describe('condição IN', () => {
  it('tira repetidos e NULL e escreve cada valor conforme o tipo', () => {
    expect(columnToInCondition('CODCLI', [10, 20, 10, null], 'NUMBER(6)', oracle)).toEqual({ sql: 'CODCLI IN (10, 20)', count: 2, hasNull: true });
    expect(columnToInCondition('NOME', ["D'ávila"], 'VARCHAR2(40)', oracle)?.sql).toBe("NOME IN ('D''ávila')");
    expect(columnToInCondition('DTMOV', [new Date(2026, 11, 25).toISOString()], 'DATE', oracle)?.sql).toBe("DTMOV IN (TO_DATE('2026-12-25', 'YYYY-MM-DD'))");
  });

  it('nome que o banco não aceita solto vai entre aspas', () => {
    expect(columnToInCondition('Total Geral', [1], undefined, oracle)?.sql).toBe('"Total Geral" IN (1)');
  });

  it('no Oracle quebra a lista a cada 1000 itens (ORA-01795); nos outros não', () => {
    const values = Array.from({ length: 1001 }, (_, i) => i);
    const sql = columnToInCondition('ID', values, 'NUMBER', oracle)!.sql;
    expect(sql.startsWith('(ID IN (0, ')).toBe(true);
    expect(sql).toContain(', 999)\n OR ID IN (1000))');
    expect(columnToInCondition('id', values, 'integer', { ...oracle, dialect: 'postgres' })!.sql).not.toContain(' OR ');
  });

  it('só NULL não gera condição', () => {
    expect(columnToInCondition('ID', [null, undefined], 'NUMBER', oracle)).toBeNull();
  });
});
