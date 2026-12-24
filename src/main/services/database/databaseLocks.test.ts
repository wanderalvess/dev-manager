import { describe, expect, it } from 'vitest';
import type { DatabaseConnectionConfig, QueryResult } from '../../../shared/types';
import type { DatabaseContext } from './databaseContext';
import { listLocks } from './databaseLocks';

type Rows = Record<string, unknown>[];
const ok = (rows: Rows): QueryResult => ({ success: true, columns: [], rows, rowCount: rows.length, executionTimeMs: 1, isQuery: true });

/** Responde cada consulta pela primeira expressão que casar com ela. */
function setup(type: DatabaseConnectionConfig['type'], answers: Array<[RegExp, Rows | string]>) {
  const calls: Array<{ sql: string; binds?: Record<string, unknown> }> = [];
  const ctx = {
    resolveConnectionConfig: (c: DatabaseConnectionConfig) => c,
    executeQuery: async (_: unknown, sql: string, _max: number, binds?: Record<string, unknown>) => {
      calls.push({ sql, binds });
      const answer = answers.find(([test]) => test.test(sql))?.[1] ?? [];
      return typeof answer === 'string' ? { ...ok([]), success: false, error: answer } : ok(answer);
    }
  } as unknown as DatabaseContext;
  return { calls, run: () => listLocks(ctx, { id: 'c', name: 'c', type } as DatabaseConnectionConfig) };
}

const oracleRow = (sid: number, extra: Record<string, unknown> = {}) => ({
  sid, serial: 7, blocker: null, user: 'LOCAL', machine: 'PC', program: 'app.exe', module: null, status: 'INACTIVE',
  seconds: 30, waitSeconds: null, txSeconds: 40, sqlId: `sql${sid}`, waitingFor: null, isHub: 0, ...extra
});

describe('listLocks no Oracle', () => {
  it('junta sessão, SQL e objetos', async () => {
    const { run, calls } = setup('oracle', [
      [/v\$session s/, [oracleRow(10, { isHub: 1 }), oracleRow(20, { blocker: 10, status: 'ACTIVE', waitSeconds: 12, waitingFor: 'LOCAL.PCPEDC' })]],
      [/v\$locked_object l JOIN/, [{ sid: 10, name: 'LOCAL.PCPEDC' }, { sid: 10, name: 'LOCAL.PCPEDI' }]],
      [/v\$sqlarea/, [{ id: 'sql10', sql: 'UPDATE PCPEDC SET A = 1 ' }]]
    ]);
    const { sessions } = await run();
    expect(sessions[0]).toMatchObject({
      id: '10', blockedBy: [], seconds: 30, transactionSeconds: 40, isRunning: false, isHub: true, sql: 'UPDATE PCPEDC SET A = 1',
      lockedObjects: ['LOCAL.PCPEDC', 'LOCAL.PCPEDI'], killSql: "ALTER SYSTEM KILL SESSION '10,7' IMMEDIATE"
    });
    expect(sessions[1]).toMatchObject({ id: '20', blockedBy: ['10'], seconds: 12, isRunning: true, isHub: false, sql: null, waitingFor: 'LOCAL.PCPEDC' });
    expect(calls[2].binds).toEqual({ q0: 'sql10', q1: 'sql20' });
  });

  it('sem trava, não lê objetos nem SQL', async () => {
    const { run, calls } = setup('oracle', []);
    expect(await run()).toEqual({ success: true, supported: true, sessions: [] });
    expect(calls).toHaveLength(1);
  });

  it('sem permissão, devolve o erro do banco', async () => {
    const { run } = setup('oracle', [[/./, 'ORA-00942: table or view does not exist']]);
    expect(await run()).toMatchObject({ success: false, sessions: [], error: expect.stringContaining('ORA-00942') });
  });
});

describe('listLocks nos outros bancos', () => {
  it('PostgreSQL: separa o que segura do que espera e descarta quem não trava ninguém', async () => {
    const row = (sid: number, blockers: string, status = 'idle in transaction') => ({ sid, blockers, user: 'u', machine: null, program: 'psql', status, sql: 'UPDATE t', seconds: 5, txSeconds: 9 });
    const { run } = setup('postgres', [
      [/pg_stat_activity/, [row(1, ''), row(2, '1,1', 'active'), row(3, '', 'idle')]],
      [/pg_locks/, [{ sid: 1, name: 't', granted: true }, { sid: 2, name: 't', granted: false }]]
    ]);
    const { sessions } = await run();
    expect(sessions.map((s) => [s.id, s.blockedBy, s.lockedObjects, s.waitingFor])).toEqual([
      ['1', [], ['t'], null],
      ['2', ['1'], [], 't']
    ]);
    expect(sessions[0].killSql).toBe('SELECT pg_terminate_backend(1)');
  });

  it('MySQL: avisa que não lê, sem consultar', async () => {
    const { run, calls } = setup('mysql', []);
    expect(await run()).toEqual({ success: true, supported: false, sessions: [] });
    expect(calls).toHaveLength(0);
  });
});
