import { describe, expect, it } from 'vitest';
import type { TableColumnInfo, TableDetails } from '../../../shared/types';
import type { LiteralContext } from '../../../shared/sqlLiteral';
import {
  changedExpressions,
  fieldFromValue,
  fieldProblem,
  fieldsFromRow,
  initialFieldFilter,
  mergeColumns,
  missingRequired,
  visibleColumns,
  type RecordFields
} from './recordForm';

const oracle: LiteralContext = { dialect: 'oracle', convertIsoDates: true };
const postgres: LiteralContext = { dialect: 'postgres', convertIsoDates: true };

const col = (name: string, over: Partial<TableColumnInfo> = {}): TableColumnInfo => ({ name, type: 'VARCHAR2(34)', nullable: true, ...over });
const COLUMNS = [
  col('NOME', { isPrimaryKey: true, nullable: false }),
  col('ID', { type: 'NUMBER(4)', nullable: false }),
  col('DTALTER', { type: 'DATE' }),
  col('OBS')
];
const text = (value: string) => ({ text: value, isNull: false });

describe('inserir', () => {
  it('só entra o que foi preenchido; em branco fica para o padrão do banco', () => {
    const fields: RecordFields = { NOME: text('X'), ID: text('10'), OBS: text('') };
    expect(changedExpressions('insert', COLUMNS, fields, {}, oracle)).toEqual([['NOME', "'X'"], ['ID', '10']]);
  });

  it('NULL marcado na tela entra no comando', () => {
    expect(changedExpressions('insert', COLUMNS, { OBS: { text: '', isNull: true } }, {}, oracle)).toEqual([['OBS', 'NULL']]);
  });

  it('"=" na frente é expressão do banco e "==" é texto', () => {
    const fields: RecordFields = { DTALTER: text('=SYSDATE'), OBS: text('==1+1') };
    expect(changedExpressions('insert', COLUMNS, fields, {}, oracle)).toEqual([['DTALTER', 'SYSDATE'], ['OBS', "'=1+1'"]]);
  });

  it('avisa as obrigatórias vazias, menos as que têm valor padrão', () => {
    const columns = [...COLUMNS, col('ATIVO', { nullable: false, defaultValue: "'S'" })];
    expect(missingRequired('insert', columns, { NOME: text('X') })).toEqual(['ID']);
  });
});

describe('duplicar e editar', () => {
  const row = { NOME: '=X', ID: 10, DTALTER: null, OBS: 'abc' };
  const original = fieldsFromRow(row, COLUMNS, true);

  it('duplicar leva os valores e deixa de fora os nulos da origem', () => {
    expect(changedExpressions('duplicate', COLUMNS, original, original, oracle)).toEqual([['NOME', "'=X'"], ['ID', '10'], ['OBS', "'abc'"]]);
  });

  it('editar só manda o que mudou', () => {
    expect(changedExpressions('edit', COLUMNS, original, original, oracle)).toEqual([]);
    expect(changedExpressions('edit', COLUMNS, { ...original, OBS: text('novo') }, original, oracle)).toEqual([['OBS', "'novo'"]]);
  });

  it('apagar o texto grava vazio; apagar número grava NULL', () => {
    const fields = { ...original, OBS: text(''), ID: text('') };
    expect(changedExpressions('edit', COLUMNS, fields, original, postgres)).toEqual([['ID', 'NULL'], ['OBS', "''"]]);
  });

  it('data da grade aparece na hora local, sem a hora quando é meia-noite', () => {
    expect(fieldFromValue(new Date(2026, 11, 23).toISOString(), 'DATE', true).text).toBe('2026-12-23');
    expect(fieldFromValue(new Date(2026, 11, 23, 8, 30).toISOString(), 'DATE', true).text).toBe('2026-12-23 08:30:00');
  });

  it('binário não é copiado: a grade só tem o tamanho', () => {
    expect(fieldFromValue('[BLOB 12 bytes]', 'BLOB', true)).toEqual(text(''));
  });
});

describe('conferência antes de gravar', () => {
  it.each([
    [text('X'.repeat(35)), col('NOME'), '35 caracteres; cabem 34'],
    [text('abc'), col('ID', { type: 'NUMBER(4)' }), 'Não é um número'],
    [text('31/02/2026'), col('D', { type: 'DATE' }), 'Use DD/MM/AAAA ou DD/MM/AAAA HH:MM'],
    [text('12,5'), col('V', { type: 'NUMBER' }), null],
    [text('=SYSDATE'), col('D', { type: 'DATE' }), null],
    [text('X'.repeat(300)), col('T', { type: 'text' }), null]
  ])('%o', (field, column, expected) => {
    expect(fieldProblem(field, column)).toBe(expected);
  });
});

describe('colunas na tela', () => {
  const wide = [...COLUMNS, ...Array.from({ length: 30 }, (_, i) => col(`C${i}`))];

  it('tabela larga abre só com chave e obrigatórias; a busca alcança todas', () => {
    expect(initialFieldFilter('insert', wide)).toBe('essential');
    expect(initialFieldFilter('insert', COLUMNS)).toBe('all');
    expect(visibleColumns(wide, {}, 'essential', '').map((c) => c.name)).toEqual(['NOME', 'ID']);
    expect(visibleColumns(wide, {}, 'essential', 'c29').map((c) => c.name)).toEqual(['C29']);
  });

  it('junta comentário, padrão e chave estrangeira do catálogo', () => {
    const details: TableDetails = {
      success: true,
      name: 'T',
      owner: 'LOCAL',
      objectType: 'TABLE',
      columns: [{ position: 1, name: 'NOME', type: 'VARCHAR2(34 CHAR)', nullable: false, isPrimaryKey: true, comment: 'Nome do parâmetro', defaultValue: "'A'" }],
      constraints: [{ name: 'FK', kind: 'FOREIGN KEY', columns: ['NOME'], refTable: 'LOCAL.PAI', refColumns: ['NOME'] }],
      indexes: [],
      triggers: []
    };
    expect(mergeColumns([COLUMNS[0]], details)[0]).toMatchObject({
      type: 'VARCHAR2(34 CHAR)',
      comment: 'Nome do parâmetro',
      defaultValue: "'A'",
      fk: { table: 'PAI', column: 'NOME' }
    });
    expect(mergeColumns([COLUMNS[0]], null)).toEqual([COLUMNS[0]]);
  });
});
