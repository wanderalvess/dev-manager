import { beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseConnectionConfig } from '../../../shared/types';
import { changesSchema, clearTablesCache, readTables, shouldAutoLoadTables, storeTables } from './databaseSchemaCache';

const conn: DatabaseConnectionConfig = { id: 'c1', name: 'Local', type: 'oracle', host: 'localhost', port: 1521, database: 'orcl', user: 'local', password: 'x' };

describe('busca automática das tabelas', () => {
  beforeEach(clearTablesCache);

  it('busca uma vez por conexão', () => {
    expect(shouldAutoLoadTables(conn)).toBe(true);
    storeTables(conn, ['PCPEDC'], null);
    expect(shouldAutoLoadTables(conn)).toBe(false);
    expect(readTables('c1')?.tables).toEqual(['PCPEDC']);
  });

  it('não repete sozinha depois de uma falha: senha errada em laço bloquearia o usuário do banco', () => {
    storeTables(conn, [], 'ORA-01017');
    expect(shouldAutoLoadTables({ ...conn })).toBe(false);
  });

  it('mudou a senha, o host ou o usuário: busca de novo', () => {
    storeTables(conn, [], 'ORA-01017');
    expect(shouldAutoLoadTables({ ...conn, password: 'certa' })).toBe(true);
    expect(shouldAutoLoadTables({ ...conn, host: '10.0.0.1' })).toBe(true);
  });

  it('renomear a conexão ou marcá-la como padrão não busca de novo', () => {
    storeTables(conn, ['A'], null);
    expect(shouldAutoLoadTables({ ...conn, name: 'Outro', isDefault: true, isProduction: true })).toBe(false);
  });

  it('sem conexão não busca', () => {
    expect(shouldAutoLoadTables(null)).toBe(false);
  });
});

describe('changesSchema', () => {
  it.each([
    ['CREATE TABLE T (A NUMBER)', true],
    ['-- nova coluna\nalter table T add B number', true],
    ['DROP VIEW V', true],
    ["ALTER SESSION SET NLS_DATE_FORMAT = 'DD/MM/YYYY'", false],
    ['CREATE UNIQUE INDEX I ON T (A)', false],
    ["INSERT INTO T VALUES ('CREATE')", false]
  ])('%s → %s', (sql, expected) => {
    expect(changesSchema(sql)).toBe(expected);
  });
});
