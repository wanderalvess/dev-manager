import type { DatabaseConnectionConfig } from '../../../shared/types';
import { MAX_IMPORT_ROW_ERRORS, type DbImportBatch, type DbImportBatchResult, type DbImportColumn, type DbImportRowError } from '../../../shared/databaseImportTypes';
import { quoteIdentifier, quoteTableName } from '../../../shared/sqlIdentifierUtils';
import { columnFamily, toSqlLiteral } from '../../../shared/sqlLiteral';
import type { SqlDialect } from '../../../shared/sqlStatementUtils';

type Row = Array<string | null>;

/** Máscara com o máximo de dígitos do Oracle: sem ela, `1.5` depende do idioma da sessão. */
const NUMBER_MASK = `${'9'.repeat(38)}D${'9'.repeat(20)}`;

/** Bind do Oracle já convertido para o tipo da coluna, sem depender de NLS. */
function oracleBind(column: DbImportColumn, position: number): string {
  const bind = `:${position}`;
  switch (columnFamily(column.type)) {
    case 'number':
      return `TO_NUMBER(${bind}, '${NUMBER_MASK}', 'NLS_NUMERIC_CHARACTERS=''.,''')`;
    case 'date':
      return `TO_DATE(${bind}, 'YYYY-MM-DD HH24:MI:SS')`;
    case 'timestamp':
    case 'timestamptz':
      return `TO_TIMESTAMP(${bind}, 'YYYY-MM-DD HH24:MI:SS.FF3')`;
    default:
      return bind;
  }
}

const insertHead = (batch: DbImportBatch, dialect: SqlDialect): string =>
  `INSERT INTO ${quoteTableName(batch.table, dialect)} (${batch.columns.map((c) => quoteIdentifier(c.name, dialect)).join(', ')})`;

export function oracleInsertSql(batch: DbImportBatch): string {
  let position = 0;
  const values = batch.columns.map((c) => (c.expression ? c.expression : oracleBind(c, ++position)));
  return `${insertHead(batch, 'oracle')} VALUES (${values.join(', ')})`;
}

/** PostgreSQL e MySQL: um INSERT com várias linhas, com o mesmo escape do formulário de registro. */
export function multiRowInsertSql(batch: DbImportBatch, rows: Row[], dialect: SqlDialect): string {
  const tuples = rows.map((row) => {
    let next = 0;
    return `(${batch.columns.map((c) => c.expression ?? toSqlLiteral(row[next++], c.type, { dialect, convertIsoDates: false })).join(', ')})`;
  });
  return `${insertHead(batch, dialect)} VALUES ${tuples.join(',\n')}`;
}

const failed = (rowErrors: DbImportRowError[], inserted: number): DbImportBatchResult => ({ success: rowErrors.length === 0, inserted, rowErrors });

/**
 * Um comando só, com os valores por bind: o Oracle interpreta uma vez e aponta cada linha recusada. Com os valores no
 * texto, cada linha viraria um SQL novo na memória do banco.
 */
async function insertOracle(handle: { conn: any; oracledb: any }, batch: DbImportBatch): Promise<DbImportBatchResult> {
  const bound = batch.columns.filter((c) => !c.expression).length;
  const sql = oracleInsertSql(batch);
  if (bound === 0) {
    for (let i = 0; i < batch.rows.length; i++) await handle.conn.execute(sql, [], { autoCommit: false });
    return failed([], batch.rows.length);
  }
  const bindDefs = Array.from({ length: bound }, (_, i) => ({
    type: handle.oracledb.STRING,
    maxSize: batch.rows.reduce((max, row) => Math.max(max, Buffer.byteLength(row[i] ?? '', 'utf8')), 1)
  }));
  const result = await handle.conn.executeMany(sql, batch.rows, { autoCommit: false, batchErrors: true, bindDefs });
  const rowErrors = (result.batchErrors ?? []).map((e: any): DbImportRowError => ({ index: Number(e.offset), message: String(e.message) }));
  return failed(rowErrors, batch.rows.length - rowErrors.length);
}

/**
 * O banco recusou a linha pelo conteúdo dela? Tabela que não existe, bloqueio, cancelamento ou falta de permissão valem
 * para todas, e tentar uma a uma só repetiria a mesma mensagem (ou a mesma espera).
 */
export function isRowError(err: any, dialect: 'postgres' | 'mysql'): boolean {
  if (dialect === 'postgres') return /^(22|23|P0001)/.test(String(err?.code ?? ''));
  const state = String(err?.sqlState ?? '');
  // 1364: obrigatória sem valor; 1366: texto que não vira número; 3819: CHECK
  return /^(22|23)|^45000$/.test(state) || [1364, 1366, 3819].includes(Number(err?.errno));
}

/**
 * Lote inteiro primeiro. Se o banco recusar, linha a linha, para dizer quais são. No PostgreSQL o savepoint é
 * obrigatório: um erro sem ele invalida a transação.
 */
async function insertMultiRow(handle: any, batch: DbImportBatch, dialect: 'postgres' | 'mysql'): Promise<DbImportBatchResult> {
  const guarded = async (rows: Row[]): Promise<string | null> => {
    await handle.query('SAVEPOINT hub_import');
    try {
      await handle.query(multiRowInsertSql(batch, rows, dialect));
      await handle.query('RELEASE SAVEPOINT hub_import');
      return null;
    } catch (err) {
      if (!isRowError(err, dialect)) throw err;
      await handle.query('ROLLBACK TO SAVEPOINT hub_import');
      return err instanceof Error ? err.message : String(err);
    }
  };

  if ((await guarded(batch.rows)) === null) return failed([], batch.rows.length);
  const rowErrors: DbImportRowError[] = [];
  let inserted = 0;
  for (let i = 0; i < batch.rows.length && rowErrors.length < MAX_IMPORT_ROW_ERRORS; i++) {
    const message = await guarded([batch.rows[i]]);
    if (message === null) inserted++;
    else rowErrors.push({ index: i, message });
  }
  return failed(rowErrors, inserted);
}

/** Grava um lote na transação aberta da sessão. Quem chama confirma ou desfaz. */
export function insertBatch(type: DatabaseConnectionConfig['type'], handle: any, batch: DbImportBatch): Promise<DbImportBatchResult> {
  return type === 'oracle' ? insertOracle(handle, batch) : insertMultiRow(handle, batch, type);
}

/** Comando que vai para a auditoria: o do lote, sem os valores. */
export const importAuditSql = (batch: DbImportBatch, dialect: SqlDialect): string => `${insertHead(batch, dialect)} -- importação: ${batch.rows.length} linha(s)`;
