import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { DbLockSession, DbLocksResult } from '../../../shared/databaseLockTypes';
import type { DatabaseConnectionConfig } from '../../../shared/types';
import { DatabaseService } from '../DatabaseService';

/**
 * Travas contra um Oracle REAL (teste/homologação, nunca produção). Usa as mesmas variáveis DM_IT_ORACLE_* de
 * databaseReal.oracle.integration.test.ts, e o usuário precisa ler as V$ de sessão.
 *
 * Cria e remove apenas a tabela DM_VALLOCK_T, e só trava as próprias sessões.
 */
const env = process.env;
const enabled = Boolean(env.DM_IT_ORACLE_HOST && env.DM_IT_ORACLE_USER && env.DM_IT_ORACLE_PASSWORD);
const TABLE = 'DM_VALLOCK_T';

describe.skipIf(!enabled)('Travas contra Oracle real', () => {
  const svc = new DatabaseService();
  const config: DatabaseConnectionConfig = {
    id: 'it-oracle-locks',
    name: 'it-oracle-locks',
    type: 'oracle',
    host: env.DM_IT_ORACLE_HOST ?? 'localhost',
    port: Number(env.DM_IT_ORACLE_PORT ?? 1521),
    database: env.DM_IT_ORACLE_SERVICE ?? 'FREEPDB1',
    user: env.DM_IT_ORACLE_USER ?? '',
    password: env.DM_IT_ORACLE_PASSWORD,
    oracleMode: 'serviceName'
  };

  const run = async (sql: string) => expect((await svc.executeQuery(config, sql)).error).toBeUndefined();
  const mine = (r: DbLocksResult): DbLockSession[] => r.sessions.filter((s) => s.lockedObjects.concat(s.waitingFor ?? []).some((o) => o.endsWith(TABLE)));
  const locks = async () => {
    const result = await svc.listLocks(config);
    expect(result.error).toBeUndefined();
    return mine(result);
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
  const update = (tab: string, id: number) => svc.executeInSession(tab, `UPDATE ${TABLE} SET QTY = QTY + 1 WHERE ID = ${id}`);

  beforeAll(async () => {
    await svc.executeQuery(config, `DROP TABLE ${TABLE} PURGE`);
    await run(`CREATE TABLE ${TABLE} (ID NUMBER PRIMARY KEY, QTY NUMBER)`);
    await run(`INSERT INTO ${TABLE} SELECT LEVEL, 0 FROM DUAL CONNECT BY LEVEL <= 3`);
  }, 60000);

  afterAll(async () => {
    await svc.closeAllSessions();
    await svc.executeQuery(config, `DROP TABLE ${TABLE} PURGE`);
  }, 60000);

  it('lê as travas com a conexão compartilhada presa numa delas', async () => {
    const holder = await openTab();
    expect((await update(holder, 3)).error).toBeUndefined();
    const stuck = svc.executeQuery(config, `LOCK TABLE ${TABLE} IN EXCLUSIVE MODE`);
    const queue = await untilWaiting(1);
    expect(queue.find((s) => s.blockedBy.length > 0)?.sql).toContain('LOCK TABLE');
    await svc.rollbackSession(holder);
    expect((await stuck).error).toBeUndefined();
  }, 60000);

  it('sem transação aberta, a tabela não aparece', async () => {
    expect(await locks()).toEqual([]);
  }, 60000);

  it('mostra a transação aberta, e depois a fila de quem espera', async () => {
    const [first, second, third] = [await openTab(), await openTab(), await openTab()];
    expect((await update(first, 1)).error).toBeUndefined();

    const [holder, ...others] = await locks();
    expect(others).toEqual([]);
    expect(holder).toMatchObject({ blockedBy: [], waitingFor: null, isHub: true, isRunning: false });
    expect(holder.sql).toContain(`UPDATE ${TABLE}`);
    expect(holder.transactionSeconds).toBeGreaterThanOrEqual(0);
    expect(holder.killSql).toMatch(/^ALTER SYSTEM KILL SESSION '\d+,\d+' IMMEDIATE$/);

    // A segunda segura o registro 2 e espera o 1; a terceira espera a segunda
    expect((await update(second, 2)).error).toBeUndefined();
    const secondWaits = update(second, 1);
    await untilWaiting(1);
    const thirdWaits = update(third, 2);
    const queue = await untilWaiting(2);

    const waiter = queue.find((s) => s.blockedBy.includes(holder.id));
    const last = queue.find((s) => s.blockedBy.includes(waiter?.id ?? ''));
    expect(waiter).toMatchObject({ isRunning: true, isHub: true });
    expect(waiter?.waitingFor?.endsWith(TABLE)).toBe(true);
    expect(waiter?.sql).toContain('WHERE ID = 1');
    expect(last?.sql).toContain('WHERE ID = 2');
    expect(last?.seconds).toBeGreaterThanOrEqual(0);

    await svc.rollbackSession(first);
    expect((await secondWaits).error).toBeUndefined();
    await svc.rollbackSession(second);
    expect((await thirdWaits).error).toBeUndefined();
    await svc.rollbackSession(third);
    expect(await locks()).toEqual([]);
  }, 60000);
});
