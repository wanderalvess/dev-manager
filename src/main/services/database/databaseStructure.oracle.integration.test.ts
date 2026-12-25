import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildStructureSql } from '../../../renderer/src/utils/structureSql';
import { diffStructure, structureItems } from '../../../renderer/src/utils/structureDiff';
import { splitSqlStatements } from '../../../shared/sqlSplitUtils';
import type { DatabaseConnectionConfig } from '../../../shared/types';
import { DatabaseService } from '../DatabaseService';

/**
 * Comparação de estrutura contra um Oracle REAL (teste/homologação, nunca produção), entre dois usuários do mesmo banco:
 * DM_IT_ORACLE_USER é a origem e DM_IT_ORACLE_USER2 (com DM_IT_ORACLE_PASSWORD2) o destino. Cria e remove só tabelas com
 * prefixo DM_VALST_; o que mais existir nos dois schemas é ignorado.
 */
const env = process.env;
const enabled = Boolean(env.DM_IT_ORACLE_HOST && env.DM_IT_ORACLE_USER && env.DM_IT_ORACLE_PASSWORD && env.DM_IT_ORACLE_USER2);

const BOTH = [
  "CREATE TABLE DM_VALST_IGUAL (ID NUMBER(10) PRIMARY KEY, NOME VARCHAR2(20 CHAR) DEFAULT 'x' NOT NULL, VALOR NUMBER(18,6), F FLOAT, R RAW(16), T TIMESTAMP(3), C CLOB, DOBRO AS (VALOR * 2))",
  'CREATE TABLE DM_VALST_ID (ID NUMBER GENERATED ALWAYS AS IDENTITY, TXT CHAR(3 BYTE))'
];
const SOURCE = [
  'CREATE INDEX DM_VALST_IX_A ON DM_VALST_IGUAL (UPPER(NOME))',
  'CREATE INDEX DM_VALST_IX_B ON DM_VALST_IGUAL (NOME, VALOR DESC)',
  "CREATE TABLE DM_VALST_MUDA (ID NUMBER(6) PRIMARY KEY, NOME VARCHAR2(40) NOT NULL, TIPO CHAR(1) DEFAULT 'S', VL NUMBER(12,2) DEFAULT 0 NOT NULL, \"DATE\" DATE DEFAULT SYSDATE)",
  'CREATE INDEX DM_VALST_IX_C ON DM_VALST_MUDA (NOME, "DATE")',
  'CREATE TABLE DM_VALST_NOVA (COD VARCHAR2(5), SEQ NUMBER(4), OBS VARCHAR2(4000), CONSTRAINT DM_VALST_NOVA_PK PRIMARY KEY (COD, SEQ))',
  'CREATE UNIQUE INDEX DM_VALST_IX_D ON DM_VALST_NOVA (SEQ)'
];
const TARGET = [
  // Mesmos índices com outro nome, e o da função com outro nome interno de coluna
  'CREATE INDEX DM_VALST_OUTRO_B ON DM_VALST_IGUAL (NOME, VALOR DESC)',
  'CREATE INDEX DM_VALST_OUTRO_A ON DM_VALST_IGUAL (UPPER(NOME))',
  "CREATE TABLE DM_VALST_MUDA (ID NUMBER(6) PRIMARY KEY, NOME VARCHAR2(20), TIPO CHAR(1) DEFAULT 'N', SOBRA NUMBER)",
  'CREATE TABLE DM_VALST_VELHA (ID NUMBER)'
];
const TABLES = ['IGUAL', 'ID', 'MUDA', 'NOVA', 'VELHA'].map((n) => `DM_VALST_${n}`);

describe.skipIf(!enabled)('Comparação de estrutura contra Oracle real', () => {
  const svc = new DatabaseService();
  const conn = (id: string, user = '', password = ''): DatabaseConnectionConfig => ({
    id, name: id, type: 'oracle', host: env.DM_IT_ORACLE_HOST ?? 'localhost', port: Number(env.DM_IT_ORACLE_PORT ?? 1521),
    database: env.DM_IT_ORACLE_SERVICE ?? 'FREEPDB1', user, password, oracleMode: 'serviceName'
  });
  const source = conn('it-ora-struct-a', env.DM_IT_ORACLE_USER, env.DM_IT_ORACLE_PASSWORD);
  const target = conn('it-ora-struct-b', env.DM_IT_ORACLE_USER2, env.DM_IT_ORACLE_PASSWORD2 ?? env.DM_IT_ORACLE_PASSWORD);
  const ok = async (config: DatabaseConnectionConfig, sql: string) => expect((await svc.executeQuery(config, sql)).error, sql).toBeUndefined();
  const drop = async () => {
    for (const config of [source, target]) for (const table of TABLES) await svc.executeQuery(config, `DROP TABLE ${table} PURGE`);
  };
  const mine = async () => {
    const r = await svc.compareStructure({ source, target });
    expect(r).toMatchObject({ success: true, skipped: [] });
    const own = (names: string[]) => names.filter((n) => n.startsWith('DM_VALST_'));
    return { different: r.different.filter((d) => d.table.startsWith('DM_VALST_')), onlySource: own(r.onlySource), onlyTarget: own(r.onlyTarget) };
  };
  const items = async (table: string) => structureItems(diffStructure(await svc.getTableDetails(source, table), await svc.getTableDetails(target, table), 'oracle'));

  beforeAll(async () => {
    await drop();
    for (const sql of [...BOTH, ...SOURCE]) await ok(source, sql);
    for (const sql of [...BOTH, ...TARGET]) await ok(target, sql);
  }, 120000);
  afterAll(drop, 60000);

  it('o resumo e o detalhe concordam, e o SQL gerado iguala os dois lados', async () => {
    expect(await mine()).toEqual({
      onlySource: ['DM_VALST_NOVA'],
      onlyTarget: ['DM_VALST_VELHA'],
      different: [{ table: 'DM_VALST_MUDA', parts: ['columns', 'defaults', 'indexes'] }]
    });
    expect(await items('DM_VALST_IGUAL')).toEqual([]);
    expect(await items('DM_VALST_ID')).toEqual([]);
    expect((await items('DM_VALST_MUDA')).map((i) => i.name)).toEqual(['NOME', 'TIPO', 'VL', 'DATE', 'SOBRA', 'DM_VALST_IX_C']);

    const sql = buildStructureSql({
      dialect: 'oracle',
      sourceName: 'a',
      targetName: 'b',
      entries: [
        { table: 'DM_VALST_MUDA', source: await svc.getTableDetails(source, 'DM_VALST_MUDA'), target: await svc.getTableDetails(target, 'DM_VALST_MUDA') },
        { table: 'DM_VALST_NOVA', source: await svc.getTableDetails(source, 'DM_VALST_NOVA') }
      ]
    });
    for (const statement of splitSqlStatements(sql)) await ok(target, statement.text);

    // A coluna que só o destino tem continua lá: o SQL nunca apaga
    expect(await mine()).toEqual({ onlySource: [], onlyTarget: ['DM_VALST_VELHA'], different: [{ table: 'DM_VALST_MUDA', parts: ['columns'] }] });
    expect((await items('DM_VALST_MUDA')).map((i) => i.name)).toEqual(['SOBRA']);
  }, 120000);
});
