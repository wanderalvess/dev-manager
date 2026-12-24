import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { DbCompareRequest } from '../../../shared/databaseCompareTypes';
import { splitSqlStatements } from '../../../shared/sqlSplitUtils';
import type { DatabaseConnectionConfig } from '../../../shared/types';
import { buildEqualizeSql } from '../../../renderer/src/utils/compareSql';
import { buildCompareView } from '../../../renderer/src/utils/compareView';
import { DatabaseService } from '../DatabaseService';

/**
 * Comparar e igualar contra PostgreSQL e MySQL REAIS (teste/homologação, nunca produção). Usa as mesmas variáveis
 * DM_IT_PG_* e DM_IT_MYSQL_* dos roteiros databaseReal.*. Com DM_IT_PG_DATABASE2 e DM_IT_MYSQL_DATABASE2, o destino é
 * outro banco do mesmo servidor. Cria e remove só a tabela dm_valcmp_t.
 */
const env = process.env;
const TABLE = 'dm_valcmp_t';

const targets = [
  {
    config: {
      id: 'it-pg-cmp', name: 'it-pg-cmp', type: 'postgres', host: env.DM_IT_PG_HOST ?? '', port: Number(env.DM_IT_PG_PORT ?? 5432),
      database: env.DM_IT_PG_DATABASE ?? 'postgres', user: env.DM_IT_PG_USER ?? '', password: env.DM_IT_PG_PASSWORD
    } as DatabaseConnectionConfig,
    database2: env.DM_IT_PG_DATABASE2,
    ddl: `CREATE TABLE ${TABLE} (codfilial varchar(2), cod integer, preco numeric(12,4), grande bigint, dt date, ts timestamp(3), tz timestamptz(3), hora time, ativo boolean,
            texto text, dados jsonb, lista text[], uid uuid, dur interval, PRIMARY KEY (codfilial, cod))`,
    full: `1234.5678, 9007199254740993, '2026-12-24', '2026-12-24 10:30:15.123', '2026-12-24 10:30:15.123-03', '08:15:00', true, 'D''água \\ 😀', '{"a": [1, "x"]}', '{a,"b,c",NULL}', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', '1 day 02:03:04'`,
    empty: Array(12).fill('NULL').join(', '),
    others: `0, 1, '1900-01-01', '1900-01-01 00:00:00', '1900-01-01 00:00:00+00', '23:59:59', false, '', '[]', '{}', 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', '5 minutes'`
  },
  {
    config: {
      id: 'it-mysql-cmp', name: 'it-mysql-cmp', type: 'mysql', host: env.DM_IT_MYSQL_HOST ?? '', port: Number(env.DM_IT_MYSQL_PORT ?? 3306),
      database: env.DM_IT_MYSQL_DATABASE ?? 'test', user: env.DM_IT_MYSQL_USER ?? '', password: env.DM_IT_MYSQL_PASSWORD, ssl: env.DM_IT_MYSQL_SSL === '1'
    } as DatabaseConnectionConfig,
    database2: env.DM_IT_MYSQL_DATABASE2,
    ddl: `CREATE TABLE ${TABLE} (codfilial VARCHAR(2), cod INT, preco DECIMAL(12,4), grande BIGINT, dt DATE, ts DATETIME(3), tz TIMESTAMP(3) NULL, hora TIME, ativo TINYINT(1),
            texto TEXT, dados JSON, situacao ENUM('A','I'), ano YEAR, PRIMARY KEY (codfilial, cod)) DEFAULT CHARSET=utf8mb4`,
    full: `1234.5678, 9007199254740993, '2026-12-24', '2026-12-24 10:30:15.123', '2026-12-24 10:30:15.123', '08:15:00', 1, 'D''água \\\\ 😀', '{"a": [1, "x"]}', 'A', 2026`,
    empty: Array(11).fill('NULL').join(', '),
    others: `0, 1, '1900-01-01', '1900-01-01 00:00:00', '1990-01-01 00:00:00', '23:59:59', 0, '', '[]', 'I', 1999`
  }
];

describe.each(targets)('Comparar e igualar em $config.type real', ({ config, database2, ddl, full, empty, others }) => {
  const enabled = Boolean(config.host && config.user && config.password);
  const svc = new DatabaseService();
  const target: DatabaseConnectionConfig = database2 ? { ...config, id: `${config.id}-2`, name: `${config.name}-2`, database: database2 } : config;
  const sides = database2 ? [config, target] : [config];
  const run = async (connection: DatabaseConnectionConfig, sql: string) => expect((await svc.executeQuery(connection, sql)).error).toBeUndefined();
  const request: DbCompareRequest = {
    table: TABLE,
    source: { connection: config, fixed: { codfilial: '1' } },
    target: { connection: target, fixed: { codfilial: '2' } }
  };

  beforeAll(async () => {
    if (!enabled) return;
    for (const side of sides) {
      await run(side, `DROP TABLE IF EXISTS ${TABLE}`);
      await run(side, ddl);
    }
    // Na origem: 1 igual, 2 cheia contra vazia, 3 vazia contra cheia, 4 cheia contra outros valores, 5 só na origem
    await run(config, `INSERT INTO ${TABLE} VALUES ('1', 1, ${full}), ('1', 2, ${full}), ('1', 3, ${empty}), ('1', 4, ${full}), ('1', 5, ${full})`);
    await run(target, `INSERT INTO ${TABLE} VALUES ('2', 1, ${full}), ('2', 2, ${empty}), ('2', 3, ${full}), ('2', 4, ${others}), ('2', 9, ${others})`);
  }, 60000);
  afterAll(async () => {
    if (enabled) for (const side of sides) await svc.executeQuery(side, `DROP TABLE IF EXISTS ${TABLE}`);
  }, 60000);

  it.skipIf(!enabled)('o SQL gerado, executado no destino, deixa as linhas iguais em todos os tipos', async () => {
    const before = await svc.compareTables(request);
    expect(before.error).toBeUndefined();
    expect(before).toMatchObject({ equal: 1, skipped: [], matchColumns: ['cod'] });
    expect(before.different.map((d) => d.key[0])).toEqual([2, 3, 4]);
    expect(before.different.map((d) => d.changes.length)).toEqual(Array(3).fill(before.columns.length - 2));

    const { columns } = await svc.getTableColumns(target, TABLE);
    const sql = buildEqualizeSql({
      table: TABLE, result: before, entries: buildCompareView(before, new Set()).entries, targetFixed: { codfilial: '2' }, targetColumns: columns,
      sourceName: 'origem', targetName: 'destino', ctx: { dialect: config.type, convertIsoDates: true }
    });
    for (const statement of splitSqlStatements(sql)) await run(target, statement.text);

    const after = await svc.compareTables(request);
    expect(after.different).toEqual([]);
    expect(after).toMatchObject({ equal: 5, onlySource: [] });
    expect(after.onlyTarget).toEqual([{ cod: 9 }]);
  }, 60000);
});
