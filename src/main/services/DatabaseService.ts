import path from 'path';
import { detectOracleClient } from '../utils/oracleClientDetect';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import { AsyncLocalStorage } from 'async_hooks';
import {
  DatabaseConnectionConfig,
  QueryResult,
  DbSchemaRelations,
  DbTableColumnsResult,
  DbTablesResult,
  ExplainPlanResult,
  OracleTracerFilter,
  OracleActiveSessionsResult,
  OracleRecentStatementsResult,
  OracleCapturedBind,
  OracleStatementBindsResult,
  OracleClientDetection,
  ParseTnsNamesResult,
  DbSessionState,
  DbObjectInfo,
  DbObjectType,
  ObjectDdlResult,
  TableDetails
} from '../../shared/types';
import { interpolateSqlBinds } from '../utils/databaseSqlUtils';
import type { ConfigService } from './ConfigService';
import type { CachedConnection, DatabaseContext } from './database/databaseContext';
import * as connection from './database/databaseConnection';
import * as queries from './database/databaseQueries';
import * as mutations from './database/databaseMutations';
import * as metadata from './database/databaseMetadata';
import * as explain from './database/databaseExplain';
import * as tracer from './database/databaseTracer';
import * as tns from './database/databaseTns';
import { getPgClient } from './database/databasePostgres';
import { getMysqlConnection } from './database/databaseMysql';
import { getOracleConnection } from './database/databaseOracle';
import { formatErrorMessage } from './database/databaseErrors';
import { closeSshTunnels, withSshRoute } from './database/sshTunnel';
import { DatabaseSessionManager } from './database/databaseSessions';
import * as relations from './database/databaseRelations';
import { compareTables } from './database/databaseCompare';
import type { DbCompareRequest, DbCompareResult } from '../../shared/databaseCompareTypes';
import { compareStructure } from './database/databaseStructure';
import type { DbStructureRequest, DbStructureResult } from '../../shared/databaseStructureTypes';
import { listInvalidObjects, recompileObject, searchCode } from './database/databaseCode';
import { listLocks } from './database/databaseLocks';
import type { DbLocksResult } from '../../shared/databaseLockTypes';
import { importAuditSql } from './database/databaseImport';
import type { DbImportBatch, DbImportBatchResult } from '../../shared/databaseImportTypes';
import type { DbCodeSearchRequest, DbCodeSearchResult, DbInvalidObjectsResult, DbObjectRef, DbRecompileResult } from '../../shared/databaseCodeTypes';
import * as schemaInfo from './database/databaseSchemaInfo';
import { DbAuditLog, type DbAuditAction, type DbAuditOrigin } from './database/dbAuditLog';

/**
 * Marca as consultas internas do Hub (metadados, tracer, explain, SQL montado pelas mutações do grid), que não
 * entram na auditoria: a fachada audita a ação de quem pediu, não cada consulta de apoio.
 */
const internalQuery = new AsyncLocalStorage<true>();

export interface DatabaseServiceOptions {
  /** Processo onde o serviço roda, para a auditoria dizer de onde veio cada comando. */
  auditOrigin?: DbAuditOrigin;
  /** Auditoria pronta (testes). Sem ela, grava em `<pasta de config>/audit` quando há ConfigService real. */
  auditLog?: DbAuditLog;
}

function defaultAuditDir(configService?: ConfigService): string | undefined {
  const file = typeof configService?.getConfigFilePath === 'function' ? configService.getConfigFilePath() : undefined;
  return file ? path.join(path.dirname(file), 'audit') : undefined;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

if (typeof (globalThis as any).__dirname === 'undefined') {
  (globalThis as any).__dirname = __dirname;
}
if (typeof (globalThis as any).__filename === 'undefined') {
  (globalThis as any).__filename = __filename;
}

/**
 * Fachada fina: mantém o estado (configService, cache de conexões, flag do thick client) e a
 * API pública; a lógica vive em ./database/*. Os módulos recebem `this.ctx`, cujas chamadas
 * voltam pela instância (late-binding), preservando a interceptação por vi.spyOn nos métodos
 * (inclusive privados). Caminhos relativos a __dirname/import.meta.url ficam aqui de propósito.
 */
export class DatabaseService {
  // Guarda a Promise da conexão (não o valor já resolvido) para que duas chamadas
  // concorrentes com a mesma cacheKey (ex: testConnection + listTables disparados
  // juntos pela UI) aguardem a MESMA conexão em vez de cada uma abrir a sua e uma
  // sobrescrever silenciosamente a outra no Map (vazando um handle nunca fechado).
  private connCache = new Map<string, Promise<CachedConnection>>();
  private static readonly IDLE_MS = 30000;
  private static oracleClientInitialized = false;
  private readonly ctx: DatabaseContext;
  private readonly sessions: DatabaseSessionManager;
  /** Auditoria dos comandos executados (quem, onde, o quê, resultado). Também usada pela restauração de backup. */
  public readonly audit: DbAuditLog;

  constructor(private configService?: ConfigService, options: DatabaseServiceOptions = {}) {
    this.audit = options.auditLog ?? new DbAuditLog(defaultAuditDir(configService), options.auditOrigin ?? 'app');
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- necessário para os getters/setters do estado privado
    const self = this;
    this.ctx = {
      get configService() { return self.configService; },
      connCache: self.connCache,
      idleMs: DatabaseService.IDLE_MS,
      get oracleClientInitialized() { return DatabaseService.oracleClientInitialized; },
      set oracleClientInitialized(value: boolean) { DatabaseService.oracleClientInitialized = value; },
      resolveConnectionConfig: (c) => self.resolveConnectionConfig(c),
      withConnection: (c, getConn, closeConn, fn, reuse) => self.withConnection(c, getConn, closeConn, fn, reuse),
      getPgClient: (c) => self.getPgClient(c),
      getMysqlConnection: (c) => self.getMysqlConnection(c),
      getOracleConnection: (c) => self.getOracleConnection(c),
      getOracleBinaryDir: () => self.getOracleBinaryDir(),
      requireNative: (id) => createRequire(import.meta.url)(id),
      executeQuery: (c, sql, maxRows, binds) => internalQuery.run(true, () => self.executeQuery(c, sql, maxRows, binds)),
      interpolateBinds: (sql, binds) => self.interpolateBinds(sql, binds),
      formatErrorMessage: (err, c) => self.formatErrorMessage(err, c),
      getOracleBindsForSqlIds: (c, ids) => self.getOracleBindsForSqlIds(c, ids)
    };
    this.sessions = new DatabaseSessionManager(this.ctx);
  }

  public resolveConnectionConfig(config: DatabaseConnectionConfig): DatabaseConnectionConfig {
    return connection.resolveConnectionConfig(this.ctx, config);
  }

  private async withConnection<T, R>(
    config: DatabaseConnectionConfig,
    getConn: () => Promise<T>,
    closeConn: (conn: T) => Promise<void>,
    fn: (conn: T) => Promise<R>,
    reuse = false
  ): Promise<R> {
    return connection.withConnection(this.ctx, config, getConn, closeConn, fn, reuse);
  }

  public async testConnection(
    config: DatabaseConnectionConfig
  ): Promise<{ success: boolean; message: string; version?: string }> {
    return queries.testConnection(this.ctx, config);
  }

  public async executeQuery(
    config: DatabaseConnectionConfig,
    sql: string,
    maxRows = 200,
    binds?: Record<string, any>
  ): Promise<QueryResult> {
    const result = await queries.executeQuery(this.ctx, config, sql, maxRows, binds);
    if (!internalQuery.getStore()) this.auditResult(config, 'query', result, sql, binds);
    return result;
  }

  private auditResult(
    config: DatabaseConnectionConfig,
    action: DbAuditAction,
    result: QueryResult,
    sql?: string,
    binds?: Record<string, any>
  ): void {
    void this.audit.record(
      this.resolveConnectionConfig(config),
      action,
      {
        success: result.success,
        blocked: result.blocked,
        rowCount: result.isQuery ? result.rowCount : undefined,
        affectedRows: result.affectedRows,
        durationMs: result.executionTimeMs,
        error: result.error
      },
      sql,
      binds
    );
  }

  /** Audita commit/rollback e outras ações sem SQL do usuário, sem nunca derrubar a ação auditada. */
  private auditSessionAction(sessionId: string, action: DbAuditAction, success: boolean, error?: string): void {
    const config = this.sessions.configOf(sessionId);
    if (config) void this.audit.record(config, action, { success, error });
  }

  // --- Especificação de objetos (Descrever tabela, DDL, árvore de objetos) ---

  public getTableDetails(config: DatabaseConnectionConfig, tableName: string): Promise<TableDetails> {
    return schemaInfo.getTableDetails(this.ctx, config, tableName);
  }

  public getSchemaRelations(config: DatabaseConnectionConfig): Promise<DbSchemaRelations> {
    return relations.getSchemaRelations(this.ctx, config);
  }

  public listTablesWithColumn(config: DatabaseConnectionConfig, column: string): Promise<DbTablesResult> {
    return relations.listTablesWithColumn(this.ctx, config, column);
  }

  /** Só leitura; a auditoria registra a consulta de dados de cada lado. */
  public compareTables(request: DbCompareRequest): Promise<DbCompareResult> {
    return internalQuery.run(true, () => compareTables(this.ctx, request, (config, result, sql) => this.auditResult(config, 'query', result, sql)));
  }

  /** Só lê o catálogo dos dois bancos. */
  public compareStructure(request: DbStructureRequest): Promise<DbStructureResult> {
    return internalQuery.run(true, () => compareStructure(this.ctx, request));
  }

  public searchCode(config: DatabaseConnectionConfig, request: DbCodeSearchRequest): Promise<DbCodeSearchResult> {
    return internalQuery.run(true, () => searchCode(this.ctx, config, request));
  }

  public listLocks(config: DatabaseConnectionConfig): Promise<DbLocksResult> {
    return internalQuery.run(true, () => listLocks(this.ctx, config));
  }

  public listInvalidObjects(config: DatabaseConnectionConfig): Promise<DbInvalidObjectsResult> {
    return internalQuery.run(true, () => listInvalidObjects(this.ctx, config));
  }

  /** Altera o banco: só o ALTER ... COMPILE entra na auditoria, não as leituras de catálogo em volta dele. */
  public recompileObject(config: DatabaseConnectionConfig, ref: DbObjectRef): Promise<DbRecompileResult> {
    return internalQuery.run(true, () => recompileObject(this.ctx, config, ref, (c, result, sql) => this.auditResult(c, 'query', result, sql)));
  }

  public getObjectDdl(config: DatabaseConnectionConfig, objectType: DbObjectType, objectName: string): Promise<ObjectDdlResult> {
    return schemaInfo.getObjectDdl(this.ctx, config, objectType, objectName);
  }

  public listObjects(config: DatabaseConnectionConfig): Promise<DbObjectInfo[]> {
    return schemaInfo.listObjects(this.ctx, config);
  }

  // --- Sessões dedicadas do editor SQL (transação manual, commit/rollback e cancelamento) ---

  public openSession(config: DatabaseConnectionConfig, autoCommit = true): Promise<DbSessionState> {
    return this.sessions.open(config, autoCommit);
  }

  public async executeInSession(
    sessionId: string,
    sql: string,
    maxRows = 200,
    binds?: Record<string, any>
  ): Promise<QueryResult & { session: DbSessionState }> {
    const config = this.sessions.configOf(sessionId);
    const result = await this.sessions.execute(sessionId, sql, maxRows, binds);
    if (config) this.auditResult(config, 'session', result, sql, binds);
    return result;
  }

  /** Lote de uma importação de planilha, na transação aberta da sessão. A auditoria guarda o comando, não os valores. */
  public async insertRowsInSession(sessionId: string, batch: DbImportBatch): Promise<DbImportBatchResult> {
    const config = this.sessions.configOf(sessionId);
    const started = Date.now();
    const result = await this.sessions.insertRows(sessionId, batch);
    if (config) {
      const error = result.error ?? result.rowErrors[0]?.message;
      this.auditResult(config, 'session', { success: result.success, columns: [], rows: [], rowCount: 0, affectedRows: result.inserted, executionTimeMs: Date.now() - started, isQuery: false, error }, importAuditSql(batch, config.type));
    }
    return result;
  }

  public getSessionState(sessionId: string): DbSessionState {
    return this.sessions.getState(sessionId);
  }

  public commitSession(sessionId: string): Promise<DbSessionState> {
    return this.auditedSessionAction(sessionId, 'commit', () => this.sessions.commit(sessionId));
  }

  public rollbackSession(sessionId: string): Promise<DbSessionState> {
    return this.auditedSessionAction(sessionId, 'rollback', () => this.sessions.rollback(sessionId));
  }

  private async auditedSessionAction(
    sessionId: string,
    action: DbAuditAction,
    run: () => Promise<DbSessionState>
  ): Promise<DbSessionState> {
    try {
      const state = await run();
      this.auditSessionAction(sessionId, action, true);
      return state;
    } catch (err) {
      this.auditSessionAction(sessionId, action, false, (err as Error)?.message);
      throw err;
    }
  }

  public setSessionAutoCommit(sessionId: string, autoCommit: boolean): Promise<DbSessionState> {
    return this.sessions.setAutoCommit(sessionId, autoCommit);
  }

  public cancelSession(sessionId: string): Promise<DbSessionState> {
    return this.sessions.cancel(sessionId);
  }

  public closeSession(sessionId: string): Promise<void> {
    return this.sessions.close(sessionId);
  }

  /** Fecha todas as sessões (com rollback do que estiver pendente). Chamado ao encerrar o app. */
  public async closeAllSessions(): Promise<void> {
    await this.sessions.closeAll();
    await closeSshTunnels();
  }

  public async insertRow(
    config: DatabaseConnectionConfig,
    tableName: string,
    values: Record<string, any>,
    sessionId?: string
  ): Promise<QueryResult> {
    const result = await mutations.insertRow(this.ctx, config, tableName, values, this.sessionExecutor(sessionId));
    this.auditResult(config, 'insert', result, `INSERT INTO ${tableName} (${Object.keys(values).join(', ')})`);
    return result;
  }

  public async updateRow(
    config: DatabaseConnectionConfig,
    tableName: string,
    changes: Record<string, any>,
    where: Record<string, any>,
    sessionId?: string
  ): Promise<QueryResult> {
    const result = await mutations.updateRow(this.ctx, config, tableName, changes, where, this.sessionExecutor(sessionId));
    this.auditResult(config, 'update', result, `UPDATE ${tableName} SET ${Object.keys(changes).join(', ')} WHERE ${Object.keys(where).join(', ')}`);
    return result;
  }

  public async deleteRow(
    config: DatabaseConnectionConfig,
    tableName: string,
    where: Record<string, any>,
    sessionId?: string
  ): Promise<QueryResult> {
    const result = await mutations.deleteRow(this.ctx, config, tableName, where, this.sessionExecutor(sessionId));
    this.auditResult(config, 'delete', result, `DELETE FROM ${tableName} WHERE ${Object.keys(where).join(', ')}`);
    return result;
  }

  /**
   * Mutações do grid na sessão da aba (mesma transação do editor). Pela conexão compartilhada, um UPDATE ficaria
   * esperando as linhas travadas pela transação manual aberta na sessão e estouraria o timeout.
   */
  private sessionExecutor(sessionId?: string): mutations.MutationExecutor | undefined {
    return sessionId ? (sql, binds) => this.sessions.execute(sessionId, sql, 1, binds) : undefined;
  }

  public interpolateBinds(sql: string, binds?: Record<string, any>): string {
    return interpolateSqlBinds(sql, binds);
  }

  public async listTables(config: DatabaseConnectionConfig): Promise<DbTablesResult> {
    return metadata.listTables(this.ctx, config);
  }

  public async getTableColumns(
    config: DatabaseConnectionConfig,
    tableName: string
  ): Promise<DbTableColumnsResult> {
    return metadata.getTableColumns(this.ctx, config, tableName);
  }

  public async explainPlan(config: DatabaseConnectionConfig, sql: string): Promise<ExplainPlanResult> {
    return explain.explainPlan(this.ctx, config, sql);
  }

  public async getOracleActiveSessions(
    config: DatabaseConnectionConfig,
    filter?: OracleTracerFilter
  ): Promise<OracleActiveSessionsResult> {
    return tracer.getOracleActiveSessions(this.ctx, config, filter);
  }

  public async getOracleRecentStatements(
    config: DatabaseConnectionConfig,
    filter?: OracleTracerFilter
  ): Promise<OracleRecentStatementsResult> {
    return tracer.getOracleRecentStatements(this.ctx, config, filter);
  }

  public async getOracleBindsForSqlIds(
    config: DatabaseConnectionConfig,
    sqlIds: string[]
  ): Promise<Map<string, OracleCapturedBind[]>> {
    return tracer.getOracleBindsForSqlIds(this.ctx, config, sqlIds);
  }

  public async getOracleStatementBinds(
    config: DatabaseConnectionConfig,
    sqlId: string,
    sqlText?: string
  ): Promise<OracleStatementBindsResult> {
    return tracer.getOracleStatementBinds(this.ctx, config, sqlId, sqlText);
  }

  /** Procura o Oracle Instant Client e o Visual C++ instalados, para o Modo Thick. */
  public detectOracleClient(): OracleClientDetection {
    return detectOracleClient();
  }

  public async parseTnsNames(filePath?: string): Promise<ParseTnsNamesResult> {
    return tns.parseTnsNames(this.ctx, filePath);
  }

  private async getPgClient(config: DatabaseConnectionConfig) {
    return withSshRoute(config, getPgClient);
  }

  private async getMysqlConnection(config: DatabaseConnectionConfig) {
    return withSshRoute(config, getMysqlConnection);
  }

  private async getOracleConnection(config: DatabaseConnectionConfig) {
    return withSshRoute(config, (routed) => getOracleConnection(this.ctx, routed));
  }

  private async formatErrorMessage(err: any, config: DatabaseConnectionConfig): Promise<string> {
    return formatErrorMessage(err, config);
  }

  // Os caminhos dependem da posição deste arquivo (__dirname), por isso não saem da fachada.
  private getOracleBinaryDir(): string | undefined {
    try {
      const candidates = [
        path.join(process.cwd(), 'node_modules', 'oracledb', 'build', 'Release'),
        path.join(__dirname, '..', '..', '..', 'node_modules', 'oracledb', 'build', 'Release'),
        path.join(__dirname, '..', 'node_modules', 'oracledb', 'build', 'Release')
      ];
      if (typeof (process as any).resourcesPath === 'string') {
        candidates.push(
          path.join((process as any).resourcesPath, 'app.asar.unpacked', 'node_modules', 'oracledb', 'build', 'Release'),
          path.join((process as any).resourcesPath, 'node_modules', 'oracledb', 'build', 'Release')
        );
      }
      return candidates.find((dir) => fs.existsSync(dir));
    } catch {
      return undefined;
    }
  }
}
