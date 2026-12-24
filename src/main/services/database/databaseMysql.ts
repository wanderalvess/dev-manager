import type { DatabaseConnectionConfig, QueryResult } from '../../../shared/types';
import { sanitizeRows } from '../../utils/databaseValueUtils';
import { applyRowLimit } from '../../../shared/sqlStatementUtils';
import { queryTimeoutMs } from '../../../shared/dbQueryTimeout';
import type { DatabaseContext } from './databaseContext';

export async function getMysqlConnection(config: DatabaseConnectionConfig) {
  let mysqlModule: any;
  try {
    mysqlModule = await import('mysql2/promise');
  } catch {
    throw new Error("Driver do MySQL não instalado. Execute: npm install mysql2");
  }

  const mysql = mysqlModule.default || mysqlModule;
  return await mysql.createConnection({
    host: config.host,
    port: config.port || 3306,
    database: config.database,
    user: config.user,
    password: config.password,
    ssl: config.ssl ? { rejectUnauthorized: false } : undefined,
    connectTimeout: 7000
  });
}

export async function testMysql(ctx: DatabaseContext, config: DatabaseConnectionConfig) {
  return ctx.withConnection(
    config,
    () => ctx.getMysqlConnection(config),
    (conn) => conn.end(),
    async (conn) => {
      const [rows] = await conn.query('SELECT VERSION() as version;');
      const version = (rows as any)?.[0]?.version || 'MySQL Conectado com Sucesso';
      return { success: true, message: 'Conexão bem-sucedida ao MySQL!', version: `MySQL ${version}` };
    }
  );
}

/** Executa um comando numa conexão MySQL já aberta. `timeoutMs` zero deixa sem limite. */
export async function runMysqlStatement(
  ctx: DatabaseContext,
  conn: any,
  sql: string,
  maxRows: number,
  startTime: number,
  timeoutMs: number,
  binds?: Record<string, any>
): Promise<QueryResult> {
  const finalSql = applyRowLimit(ctx.interpolateBinds(sql, binds), 'mysql', maxRows);
  const [result, fields] = await conn.query({ sql: finalSql, timeout: timeoutMs });
  const executionTimeMs = Date.now() - startTime;

  if (Array.isArray(result) && fields) {
    // É um SELECT / resultado com colunas
    const columns = (fields as any[]).map((f) => f.name);
    const rawRows = (result as Record<string, any>[]).slice(0, maxRows);
    return {
      success: true,
      columns,
      rows: sanitizeRows(rawRows, columns),
      rowCount: rawRows.length,
      executionTimeMs,
      isQuery: true,
      truncated: result.length > maxRows
    };
  }

  // É um UPDATE / INSERT / DELETE (OkPacket)
  const affectedRows = (result as any)?.affectedRows ?? 0;
  return {
    success: true,
    columns: [],
    rows: [],
    rowCount: 0,
    affectedRows,
    executionTimeMs,
    isQuery: false
  };
}

const KILL_TIMEOUT_MS = 7000;

/**
 * No mysql2 o limite só avisa: o comando segue no servidor e a conexão espera por ele até para fechar. Aqui ele é
 * interrompido por outra conexão, como no botão Cancelar. Se o servidor não atende, a conexão é derrubada.
 */
async function stopTimedOutQuery(ctx: DatabaseContext, config: DatabaseConnectionConfig, conn: any): Promise<void> {
  try {
    const killer = await ctx.getMysqlConnection(config);
    try {
      await killer.query({ sql: `KILL QUERY ${Number(conn.threadId)}`, timeout: KILL_TIMEOUT_MS });
    } finally {
      killer.destroy();
    }
  } catch {
    conn.destroy();
  }
}

export async function executeMysql(
  ctx: DatabaseContext,
  config: DatabaseConnectionConfig,
  sql: string,
  maxRows: number,
  startTime: number,
  binds?: Record<string, any>
): Promise<QueryResult> {
  return ctx.withConnection(
    config,
    () => ctx.getMysqlConnection(config),
    (conn) => conn.end(),
    async (conn) => {
      try {
        return await runMysqlStatement(ctx, conn, sql, maxRows, startTime, queryTimeoutMs(config), binds);
      } catch (err: any) {
        if (err?.code === 'PROTOCOL_SEQUENCE_TIMEOUT') await stopTimedOutQuery(ctx, config, conn);
        throw err;
      }
    },
    true
  );
}
