import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { DbImportBatch } from '../../../shared/databaseImportTypes';
import type { DatabaseConnectionConfig } from '../../../shared/types';
import { DatabaseService } from '../DatabaseService';

/**
 * Importação contra PostgreSQL e MySQL REAIS (teste/homologação, nunca produção). Usa as mesmas variáveis DM_IT_PG_* e
 * DM_IT_MYSQL_* dos roteiros databaseReal.*. Cria e remove só a tabela dm_valimp_t.
 */
const env = process.env;
const TABLE = 'dm_valimp_t';

const targets = [
  {
    config: {
      id: 'it-pg-import', name: 'it-pg-import', type: 'postgres', host: env.DM_IT_PG_HOST ?? '', port: Number(env.DM_IT_PG_PORT ?? 5432),
      database: env.DM_IT_PG_DATABASE ?? 'postgres', user: env.DM_IT_PG_USER ?? '', password: env.DM_IT_PG_PASSWORD
    } as DatabaseConnectionConfig,
    ddl: `CREATE TABLE ${TABLE} (id bigint PRIMARY KEY, preco numeric(12,4), nome varchar(20) NOT NULL, dt date, ts timestamp(3), ativo boolean, obs text, criado date)`,
    types: ['bigint', 'numeric(12,4)', 'character varying(20)', 'date', 'timestamp without time zone', 'boolean', 'text'],
    booleans: ['true', 'false'],
    read: `SELECT id::text AS id, preco::text AS preco, nome, dt::text AS dt, to_char(ts, 'YYYY-MM-DD HH24:MI:SS.MS') AS ts, CASE WHEN ativo THEN 'S' ELSE 'N' END AS ativo,
                  length(obs) AS tamanho, CASE WHEN criado = CURRENT_DATE THEN 1 ELSE 0 END AS hoje FROM ${TABLE} WHERE id < 10 ORDER BY id`,
    refused: ['duplicate key', 'null value', 'value too long'],
    missing: 'does not exist'
  },
  {
    config: {
      id: 'it-mysql-import', name: 'it-mysql-import', type: 'mysql', host: env.DM_IT_MYSQL_HOST ?? '', port: Number(env.DM_IT_MYSQL_PORT ?? 3306),
      database: env.DM_IT_MYSQL_DATABASE ?? 'test', user: env.DM_IT_MYSQL_USER ?? '', password: env.DM_IT_MYSQL_PASSWORD, ssl: env.DM_IT_MYSQL_SSL === '1'
    } as DatabaseConnectionConfig,
    ddl: `CREATE TABLE ${TABLE} (id BIGINT PRIMARY KEY, preco DECIMAL(12,4), nome VARCHAR(20) NOT NULL, dt DATE, ts DATETIME(3), ativo TINYINT(1), obs LONGTEXT, criado DATE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    types: ['bigint', 'decimal(12,4)', 'varchar(20)', 'date', 'datetime(3)', 'tinyint(1)', 'longtext'],
    booleans: ['1', '0'],
    read: `SELECT CAST(id AS CHAR) AS id, CAST(preco AS CHAR) AS preco, nome, CAST(dt AS CHAR) AS dt, CAST(ts AS CHAR) AS ts, IF(ativo, 'S', 'N') AS ativo,
                  CHAR_LENGTH(obs) AS tamanho, IF(criado = CURRENT_DATE, 1, 0) AS hoje FROM ${TABLE} WHERE id < 10 ORDER BY id`,
    refused: ['Duplicate entry', 'cannot be null', 'Data too long'],
    missing: "doesn't exist"
  }
];

describe.each(targets)('Importação contra $config.type real', ({ config, ddl, types, booleans, read, refused, missing }) => {
  const enabled = Boolean(config.host && config.user && config.password);
  const svc = new DatabaseService();
  const columns: DbImportBatch['columns'] = [
    ...['id', 'preco', 'nome', 'dt', 'ts', 'ativo', 'obs'].map((name, i) => ({ name, type: types[i] })),
    { name: 'criado', type: 'date', expression: 'CURRENT_DATE' }
  ];
  const row = (id: number, nome: string | null = 'x'): Array<string | null> => [String(id), '1', nome, null, null, null, null];
  const query = async (sql: string) => {
    const result = await svc.executeQuery(config, sql);
    expect(result.error).toBeUndefined();
    return result.rows;
  };
  const total = async () => Number((await query(`SELECT COUNT(*) AS n FROM ${TABLE}`))[0].n);
  const insert = (id: string, rows: DbImportBatch['rows'], table = TABLE) => svc.insertRowsInSession(id, { table, columns, rows });
  const withSession = async <T,>(fn: (id: string) => Promise<T>): Promise<T> => {
    const { sessionId } = await svc.openSession(config, false);
    try {
      return await fn(sessionId);
    } finally {
      await svc.closeSession(sessionId);
    }
  };

  beforeAll(async () => {
    if (!enabled) return;
    await query(`DROP TABLE IF EXISTS ${TABLE}`);
    await query(ddl);
  }, 60000);
  afterAll(async () => {
    if (!enabled) return;
    await svc.closeAllSessions();
    await svc.executeQuery(config, `DROP TABLE IF EXISTS ${TABLE}`);
  }, 60000);

  it.skipIf(!enabled)('grava cada tipo sem perder nada, e texto que parece SQL continua texto', async () => {
    const tricky = [`'); DROP TABLE`, 'C:\\temp\\', "D'água 😀", 'a\nb\tc'];
    await withSession(async (id) => {
      const rows = [
        ['1', '1234.5678', tricky[0], '2026-12-24', '2026-12-24 10:30:15.123', booleans[0], 'ç'.repeat(5000)],
        ['2', '-0.0001', tricky[1], '1900-01-01', '1900-01-01 00:00:00', booleans[1], null],
        ['3', null, tricky[2], null, null, booleans[0], ''],
        ['4', '0', tricky[3], null, null, booleans[0], '%_:x ?']
      ];
      expect(await insert(id, rows)).toEqual({ success: true, inserted: 4, rowErrors: [] });
      await svc.commitSession(id);
    });
    const rows = await query(read);
    expect(rows.map((r) => r.nome)).toEqual(tricky);
    expect(rows[0]).toMatchObject({ id: '1', preco: '1234.5678', dt: '2026-12-24', ts: '2026-12-24 10:30:15.123', ativo: 'S', hoje: 1 });
    expect(rows[1]).toMatchObject({ preco: '-0.0001', dt: '1900-01-01', ts: '1900-01-01 00:00:00.000', ativo: 'N', tamanho: null });
    expect(rows.map((r) => (r.tamanho === null ? null : Number(r.tamanho)))).toEqual([5000, null, 0, 6]);
  }, 60000);

  it.skipIf(!enabled)('aponta as linhas recusadas, e desfazer não deixa nenhuma', async () => {
    const before = await total();
    await withSession(async (id) => {
      const rows = Array.from({ length: 500 }, (_, i) => row(i + 100));
      rows[13] = row(100);
      rows[300] = row(9000, null);
      rows[301] = row(9001, 'ç'.repeat(21));
      const result = await insert(id, rows);
      expect(result).toMatchObject({ success: false, inserted: 497 });
      expect(result.rowErrors.map((e) => e.index)).toEqual([13, 300, 301]);
      result.rowErrors.forEach((e, i) => expect(e.message).toContain(refused[i]));
      await svc.rollbackSession(id);
    });
    expect(await total()).toBe(before);
  }, 60000);

  it.skipIf(!enabled)('parar com um lote esperando uma trava não grava nada', async () => {
    const before = await total();
    await withSession(async (holder) => {
      await insert(holder, [row(5000)]);
      const { sessionId: waiting } = await svc.openSession(config, false);
      expect((await insert(waiting, [row(5001)])).success).toBe(true);
      const pending = insert(waiting, [row(5000), row(5002)]);
      await new Promise((resolve) => setTimeout(resolve, 1000));
      const start = Date.now();
      await svc.cancelSession(waiting);
      // Aqui o driver interrompe de verdade: o lote volta com a trava ainda presa
      expect((await pending).success).toBe(false);
      expect(Date.now() - start).toBeLessThan(4000);
      await svc.closeSession(waiting);
    });
    expect(await total()).toBe(before);
  }, 60000);

  it.skipIf(!enabled)('tabela que não existe é falha do lote', async () => {
    const result = await withSession((id) => insert(id, [row(1)], 'dm_valimp_nao_existe'));
    expect(result).toMatchObject({ success: false, rowErrors: [] });
    expect(result.error).toContain(missing);
  }, 60000);
});
