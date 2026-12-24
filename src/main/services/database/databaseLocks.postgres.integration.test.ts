import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { DbLockSession } from '../../../shared/databaseLockTypes';
import type { DatabaseConnectionConfig } from '../../../shared/types';
import { DatabaseService } from '../DatabaseService';

/**
 * Travas contra um PostgreSQL REAL (teste/homologação, nunca produção). Usa as mesmas variáveis DM_IT_PG_* de
 * databaseReal.postgres.integration.test.ts. Cria e remove só a tabela dm_vallock_t, e só trava as próprias sessões.
 */
const env = process.env;
const enabled = Boolean(env.DM_IT_PG_HOST && env.DM_IT_PG_USER && env.DM_IT_PG_PASSWORD);
const TABLE = 'dm_vallock_t';

describe.skipIf(!enabled)('Travas contra PostgreSQL real', () => {
  const svc = new DatabaseService();
  const config: DatabaseConnectionConfig = {
    id: 'it-pg-locks',
    name: 'it-pg-locks',
    type: 'postgres',
    host: env.DM_IT_PG_HOST ?? 'localhost',
    port: Number(env.DM_IT_PG_PORT ?? 5432),
    database: env.DM_IT_PG_DATABASE ?? 'postgres',
    user: env.DM_IT_PG_USER ?? '',
    password: env.DM_IT_PG_PASSWORD
  };

  const run = async (sql: string) => expect((await svc.executeQuery(config, sql)).error).toBeUndefined();
  const locks = async (): Promise<DbLockSession[]> => {
    const result = await svc.listLocks(config);
    expect(result.error).toBeUndefined();
    return result.sessions.filter((s) => s.lockedObjects.concat(s.waitingFor ?? [], s.sql ?? []).some((o) => o.includes(TABLE)));
  };
  const untilWaiting = async (count: number): Promise<DbLockSession[]> => {
    for (let i = 0; i < 40; i++) {
      const found = await locks();
      if (found.filter((s) => s.blockedBy.length > 0).length >= count) return found;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    throw new Error('A espera pela trava não apareceu.');
  };
  const openTab = async () => (await svc.openSession(config, false)).sessionId;
  const update = (tab: string, id: number) => svc.executeInSession(tab, `UPDATE ${TABLE} SET qty = qty + 1 WHERE id = ${id}`);

  beforeAll(async () => {
    await run(`DROP TABLE IF EXISTS ${TABLE}`);
    await run(`CREATE TABLE ${TABLE} (id integer PRIMARY KEY, qty integer)`);
    await run(`INSERT INTO ${TABLE} SELECT g, 0 FROM generate_series(1, 3) g`);
  }, 60000);

  afterAll(async () => {
    await svc.closeAllSessions();
    await svc.executeQuery(config, `DROP TABLE IF EXISTS ${TABLE}`);
  }, 60000);

  it('lê as travas com a conexão compartilhada presa numa delas', async () => {
    const holder = await openTab();
    expect((await update(holder, 3)).error).toBeUndefined();
    const stuck = svc.executeQuery(config, `ALTER TABLE ${TABLE} ADD COLUMN extra integer`);
    const waiter = (await untilWaiting(1)).find((s) => s.blockedBy.length > 0);
    expect(waiter?.sql).toContain('ALTER TABLE');
    expect(waiter?.waitingFor).toContain(TABLE);
    await svc.rollbackSession(holder);
    expect((await stuck).error).toBeUndefined();
  }, 60000);

  it('mostra a transação aberta e a fila de quem espera', async () => {
    const [first, second, third] = [await openTab(), await openTab(), await openTab()];
    expect((await update(first, 1)).error).toBeUndefined();

    const [holder, ...others] = await locks();
    expect(others).toEqual([]);
    expect(holder).toMatchObject({ blockedBy: [], waitingFor: null, isRunning: false });
    expect(holder.lockedObjects.some((o) => o.endsWith(TABLE))).toBe(true);
    expect(holder.transactionSeconds).toBeGreaterThanOrEqual(0);

    expect((await update(second, 2)).error).toBeUndefined();
    const secondWaits = update(second, 1);
    await untilWaiting(1);
    const thirdWaits = update(third, 2);
    const queue = await untilWaiting(2);

    const waiter = queue.find((s) => s.blockedBy.includes(holder.id));
    const last = queue.find((s) => s.blockedBy.includes(waiter?.id ?? ''));
    expect(waiter).toMatchObject({ isRunning: true });
    expect(waiter?.sql).toContain('WHERE id = 1');
    expect(last?.sql).toContain('WHERE id = 2');
    expect(last?.seconds).toBeGreaterThanOrEqual(0);

    expect(holder.killSql).toBe(`SELECT pg_terminate_backend(${holder.id})`);
    await svc.rollbackSession(first);
    expect((await secondWaits).error).toBeUndefined();
    await svc.rollbackSession(second);
    expect((await thirdWaits).error).toBeUndefined();
    await svc.rollbackSession(third);
    expect(await locks()).toEqual([]);
  }, 60000);
});
