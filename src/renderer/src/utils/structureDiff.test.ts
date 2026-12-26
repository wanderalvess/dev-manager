import { describe, expect, it } from 'vitest';
import type { TableColumnDetail, TableConstraintDetail, TableDetails, TableIndexDetail } from '../../../shared/types';
import { diffStructure, structureItems } from './structureDiff';

const col = (name: string, type = 'VARCHAR2(10)', extra: Partial<TableColumnDetail> = {}): TableColumnDetail => ({ position: 1, name, type, nullable: true, isPrimaryKey: false, ...extra });
const pk = (...columns: string[]): TableConstraintDetail => ({ name: 'PK_T', kind: 'PRIMARY KEY', columns });
const idx = (name: string, columns: string[], extra: Partial<TableIndexDetail> = {}): TableIndexDetail => ({ name, unique: false, primary: false, type: 'NORMAL', columns, ...extra });
const table = (columns: TableColumnDetail[], extra: Partial<TableDetails> = {}): TableDetails => ({ success: true, name: 'T', objectType: 'TABLE', columns, constraints: [], indexes: [], triggers: [], ...extra });
const summary = (a: TableDetails, b: TableDetails) => structureItems(diffStructure(a, b, 'oracle')).map((i) => [i.name, i.sourceText, i.targetText]);

describe('diffStructure', () => {
  it('colunas: falta, sobra e muda; ordem, comentário e espaço no padrão não contam', () => {
    const a = table([col('A'), col('B', 'NUMBER(10,2)', { nullable: false }), col('C', 'CHAR(1)', { defaultValue: "'S' " }), col('NOVA')]);
    const b = table([col('C', 'CHAR(1)', { defaultValue: "'S'", comment: 'x', position: 9 }), col('A', 'VARCHAR2(5)'), col('B', 'NUMBER(10,2)'), col('VELHA')]);
    expect(summary(a, b)).toEqual([
      ['A', 'VARCHAR2(10)', 'VARCHAR2(5)'],
      ['B', 'NUMBER(10,2) NOT NULL', 'NUMBER(10,2)'],
      ['NOVA', 'VARCHAR2(10)', null],
      ['VELHA', null, 'VARCHAR2(10)']
    ]);
  });

  it('índice casa pela definição: outro nome não é diferença, outra coluna é', () => {
    const a = table([col('A')], { indexes: [idx('I1', ['A', 'B']), idx('I2', ['C']), idx('I3', ['SYS_NC00012$']), idx('I4', ['D'])] });
    const b = table([col('A')], { indexes: [idx('OUTRO', ['A', 'B']), idx('I2', ['C', 'D']), idx('X', ['SYS_NC00099$']), idx('I9', ['E'])] });
    expect(summary(a, b)).toEqual([['I2', '(C)', '(C, D)'], ['I4', '(D)', null], ['I9', null, '(E)']]);
  });

  it('chave primária que falta aparece uma vez, sem repetir o índice dela', () => {
    const a = table([col('A')], { constraints: [pk('A')], indexes: [idx('PK_T', ['A'], { unique: true })] });
    expect(summary(a, table([col('A')]))).toEqual([['Chave primária', '(A)', null]]);
    expect(summary(a, a)).toEqual([]);
  });

  it('PostgreSQL: o schema e o nome do índice na definição não contam', () => {
    const pg = (schema: string, name: string) => table([col('a')], { indexes: [idx(name, ['a'], { type: 'btree', definition: `CREATE INDEX ${name} ON ${schema}.t USING btree (lower(a)) WHERE (a IS NOT NULL)` })] });
    expect(structureItems(diffStructure(pg('public', 'i'), pg('loja', 'j'), 'postgres'))).toEqual([]);
  });
});
