import { describe, expect, it } from 'vitest';
import type { CompareEntry } from './compareView';
import { buildEqualizeSql, type EqualizeInput } from './compareSql';

const columns = [
  { name: 'NOME', type: 'VARCHAR2(40)' }, { name: 'CODFILIAL', type: 'VARCHAR2(2)' }, { name: 'VALOR', type: 'VARCHAR2(100)' }, { name: 'QT', type: 'NUMBER(10,2)' }
];
const base: EqualizeInput = {
  table: 'PCPARAMFILIAL', result: { columns, matchColumns: ['NOME'], skipped: [] }, entries: [], targetFixed: { CODFILIAL: '2' },
  targetColumns: columns, sourceName: 'Teste', targetName: 'Cliente', ctx: { dialect: 'oracle', convertIsoDates: true }
};
const different: CompareEntry = { id: '1', kind: 'different', key: ["D'AGUA"], changes: [{ column: 'VALOR', source: null, target: 'N' }, { column: 'QT', source: '1.5', target: 2 }] };
const missing: CompareEntry = { id: '2', kind: 'onlySource', key: ['B'], changes: [], row: { NOME: 'B', CODFILIAL: '1', VALOR: 'S' } };
const extra: CompareEntry = { id: '3', kind: 'onlyTarget', key: ['C'], changes: [] };
const build = (input: Partial<EqualizeInput>) => buildEqualizeSql({ ...base, ...input });

describe('buildEqualizeSql', () => {
  it('UPDATE leva só o que mudou, com o valor da origem e a chave do destino', () => {
    const sql = build({ entries: [different] });
    expect(sql).toContain("UPDATE PCPARAMFILIAL\n   SET VALOR = NULL,\n       QT = 1.5\n WHERE NOME = 'D''AGUA'\n   AND CODFILIAL = '2';");
  });

  it('INSERT entra na filial do destino, não na da origem', () => {
    const sql = build({ entries: [missing] });
    expect(sql).toMatch(/INSERT INTO PCPARAMFILIAL \(\s*NOME,\s*CODFILIAL,\s*VALOR\s*\) VALUES \(\s*'B',\s*'2',\s*'S'\s*\);/);
  });

  it('coluna vazia na origem com valor padrão no destino vai como NULL', () => {
    const targetColumns = columns.map((c) => (c.name === 'QT' ? { ...c, defaultValue: '1' } : c));
    expect(build({ entries: [missing], targetColumns })).toMatch(/'S',\s*NULL\s*\)/);
  });

  it('nunca gera DELETE: o que só existe no destino fica de fora', () => {
    const sql = build({ entries: [different, missing, extra] });
    expect(sql).toContain('1 UPDATE e 1 INSERT.');
    expect(sql.match(/^[A-Z]+/gm)).toEqual(['UPDATE', 'INSERT']);
    expect(sql).not.toMatch(/DELETE|'C'/i);
  });

  it('avisa o que ficou por preencher e o que não foi copiado', () => {
    const targetColumns = [...columns, { name: 'NOVA', type: 'NUMBER', nullable: false }, { name: 'COMPADRAO', type: 'NUMBER', nullable: false, defaultValue: '0' }];
    const sql = build({ entries: [missing], targetColumns, result: { columns, matchColumns: ['NOME'], skipped: ['FOTO'] } });
    expect(sql).toContain('não vira texto: FOTO.');
    expect(sql).toContain('que a origem não tem: NOVA.');
    expect(build({ entries: [different], targetColumns })).not.toContain('NOVA');
  });

  it('nome de conexão com quebra de linha não escapa do comentário', () => {
    const sql = build({ entries: [different], targetName: 'X\nDROP TABLE A;' });
    expect(sql.split('\n').some((l) => l.startsWith('DROP'))).toBe(false);
  });
});
