import type { DatabaseConnectionConfig } from '../../../shared/types';
import type { DbLockSession, DbLocksResult } from '../../../shared/databaseLockTypes';
import { withOwnConnection } from './databaseConnection';
import type { DatabaseContext } from './databaseContext';
import { runner, type Run } from './databaseSchemaInfo';

type Row = Record<string, any>;

const text = (value: unknown): string | null => (value === null || value === undefined || value === '' ? null : String(value));
const number = (value: unknown): number | null => (value === null || value === undefined ? null : Number(value));

/**
 * Entram as sessões que esperam, as que travam e as que seguram objeto numa transação aberta. O processo do cliente
 * vem como "pid" (Thin) ou "pid:thread" (Thick): só o pid diz se a sessão é deste Hub.
 */
const ORACLE_SESSIONS_SQL = `
  SELECT s.sid AS "sid", s.serial# AS "serial", s.blocking_session AS "blocker", s.username AS "user", s.machine AS "machine",
         s.program AS "program", s.module AS "module", s.status AS "status", s.last_call_et AS "seconds",
         CASE WHEN s.blocking_session IS NOT NULL THEN s.seconds_in_wait END AS "waitSeconds",
         ROUND((SYSDATE - t.start_date) * 86400) AS "txSeconds", NVL(s.sql_id, s.prev_sql_id) AS "sqlId",
         CASE WHEN s.blocking_session IS NOT NULL AND s.row_wait_obj# > 0
              THEN (SELECT o.owner || '.' || o.object_name FROM all_objects o WHERE o.object_id = s.row_wait_obj#) END AS "waitingFor",
         CASE WHEN s.machine = me.machine AND REGEXP_SUBSTR(s.process, '^[0-9]+') = REGEXP_SUBSTR(me.process, '^[0-9]+') THEN 1 ELSE 0 END AS "isHub"
    FROM v$session s
    JOIN v$session me ON me.sid = SYS_CONTEXT('USERENV', 'SID')
    LEFT JOIN v$transaction t ON t.addr = s.taddr
   WHERE s.blocking_session IS NOT NULL
      OR s.sid IN (SELECT b.blocking_session FROM v$session b WHERE b.blocking_session IS NOT NULL)
      OR s.sid IN (SELECT l.session_id FROM v$locked_object l)`;

const ORACLE_OBJECTS_SQL = `
  SELECT DISTINCT l.session_id AS "sid", o.owner || '.' || o.object_name AS "name"
    FROM v$locked_object l JOIN all_objects o ON o.object_id = l.object_id
   ORDER BY 2`;

/** O Oracle aceita até 1.000 valores num IN. Mais sessões que isso com trava já não cabe na tela. */
const MAX_SQL_IDS = 1000;

/** Texto por SQL_ID, numa consulta à parte: juntar a V$SQLAREA inteira pesa num banco com muito SQL em memória. */
async function oracleSqlTexts(run: Run, rows: Row[]): Promise<Map<string, string>> {
  const ids = [...new Set(rows.map((r) => text(r.sqlId)).filter((id): id is string => id !== null))].slice(0, MAX_SQL_IDS);
  if (ids.length === 0) return new Map();
  const binds = Object.fromEntries(ids.map((id, i) => [`q${i}`, id]));
  const found = await run(`SELECT sql_id AS "id", sql_fulltext AS "sql" FROM v$sqlarea WHERE sql_id IN (${ids.map((_, i) => `:q${i}`).join(', ')})`, binds);
  return new Map(found.map((r) => [String(r.id), String(r.sql ?? '')]));
}

async function oracleLocks(run: Run): Promise<DbLockSession[]> {
  const rows = await run(ORACLE_SESSIONS_SQL);
  if (rows.length === 0) return [];
  const objects = objectsBySession(await run(ORACLE_OBJECTS_SQL), 'sid');
  const sqlTexts = await oracleSqlTexts(run, rows);
  return rows.map((r) => {
    const id = String(r.sid);
    const isWaiting = r.blocker !== null && r.blocker !== undefined;
    return {
      ...common({ ...r, sql: sqlTexts.get(String(r.sqlId)) }, id, objects),
      blockedBy: isWaiting ? [String(r.blocker)] : [],
      seconds: number(isWaiting ? r.waitSeconds : r.seconds),
      isRunning: r.status === 'ACTIVE',
      isHub: Number(r.isHub) === 1,
      killSql: `ALTER SYSTEM KILL SESSION '${Number(r.sid)},${Number(r.serial)}' IMMEDIATE`
    };
  });
}

/** `relation` fica de fora do que uma transação só leu: AccessShareLock não trava ninguém no dia a dia. */
const POSTGRES_OBJECTS_SQL = `
  SELECT DISTINCT l.pid AS "sid", l.relation::regclass::text AS "name", l.granted AS "granted"
    FROM pg_locks l JOIN pg_class c ON c.oid = l.relation
   WHERE l.locktype IN ('relation', 'tuple') AND l.mode <> 'AccessShareLock' AND c.relkind IN ('r', 'p', 'm')
     AND l.database = (SELECT oid FROM pg_database WHERE datname = current_database()) AND l.pid <> pg_backend_pid()
   ORDER BY 2`;

const POSTGRES_SESSIONS_SQL = `
  SELECT a.pid AS "sid", array_to_string(pg_blocking_pids(a.pid), ',') AS "blockers", a.usename AS "user", a.client_addr::text AS "machine",
         a.application_name AS "program", a.state AS "status", a.query AS "sql",
         ROUND(EXTRACT(EPOCH FROM clock_timestamp() - a.state_change)) AS "seconds",
         ROUND(EXTRACT(EPOCH FROM clock_timestamp() - a.xact_start)) AS "txSeconds"
    FROM pg_stat_activity a
   WHERE a.datname = current_database() AND a.pid <> pg_backend_pid()`;

async function postgresLocks(run: Run): Promise<DbLockSession[]> {
  const rows = await run(POSTGRES_SESSIONS_SQL);
  const locks = await run(POSTGRES_OBJECTS_SQL);
  const held = objectsBySession(locks.filter((l) => l.granted), 'sid');
  const wanted = objectsBySession(locks.filter((l) => !l.granted), 'sid');
  const sessions = rows.map((r): DbLockSession => {
    const id = String(r.sid);
    // Um PID pode vir repetido quando vários processos paralelos da mesma consulta travam
    const blockedBy = [...new Set(String(r.blockers ?? '').split(',').filter(Boolean))];
    return {
      ...common(r, id, held),
      blockedBy,
      waitingFor: wanted.get(id)?.[0] ?? null,
      seconds: number(r.seconds),
      isRunning: r.status === 'active',
      isHub: false,
      killSql: `SELECT pg_terminate_backend(${Number(r.sid)})`
    };
  });
  const blockers = new Set(sessions.flatMap((s) => s.blockedBy));
  return sessions.filter((s) => s.blockedBy.length > 0 || blockers.has(s.id) || s.lockedObjects.length > 0);
}

function common(r: Row, id: string, objects: Map<string, string[]>) {
  return {
    id,
    user: text(r.user),
    machine: text(r.machine),
    program: text(r.program),
    module: text(r.module),
    transactionSeconds: number(r.txSeconds),
    sql: text(r.sql)?.trim() ?? null,
    waitingFor: text(r.waitingFor),
    lockedObjects: objects.get(id) ?? []
  };
}

function objectsBySession(rows: Row[], key: string): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const r of rows) map.set(String(r[key]), [...(map.get(String(r[key])) ?? []), String(r.name)]);
  return map;
}

/** Quem trava, quem espera e quem segura objeto com a transação aberta. Só leitura. */
export async function listLocks(ctx: DatabaseContext, connection: DatabaseConnectionConfig): Promise<DbLocksResult> {
  const config = ctx.resolveConnectionConfig(connection);
  if (config.type === 'mysql') return { success: true, supported: false, sessions: [] };
  try {
    const run = runner(ctx, config);
    const sessions = await withOwnConnection('locks', () => (config.type === 'oracle' ? oracleLocks(run) : postgresLocks(run)));
    return { success: true, supported: true, sessions };
  } catch (err) {
    return { success: false, supported: true, sessions: [], error: err instanceof Error ? err.message : String(err) };
  }
}
