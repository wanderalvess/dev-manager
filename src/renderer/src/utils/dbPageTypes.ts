import type { DatabaseType, QueryResult, TableColumnInfo } from '../../../shared/types';

export const DEFAULT_PORTS: Record<DatabaseType, number> = {
  oracle: 1521,
  mysql: 3306,
  postgres: 5432
};

export interface ExecutionHistoryItem {
  id: string;
  sql: string;
  /** Vazio nos itens gravados antes de o histórico guardar a conexão e a data. */
  connectionId?: string;
  connectionName: string;
  at?: string;
  timestamp: string;
  success: boolean;
  timeMs: number;
  rowCount?: number;
  affectedRows?: number;
  error?: string;
  /** Quantos comandos, quando foi um script. */
  statements?: number;
}

type RunOutcome = Pick<QueryResult, 'success' | 'executionTimeMs' | 'rowCount' | 'affectedRows' | 'error'>;

export function toHistoryItem(sql: string, connection: { id: string; name: string }, res: RunOutcome, statements?: number): ExecutionHistoryItem {
  const now = new Date();
  return {
    id: `hist_${now.getTime()}_${Math.random().toString(36).slice(2, 7)}`,
    sql,
    connectionId: connection.id,
    connectionName: connection.name,
    at: now.toISOString(),
    timestamp: now.toLocaleTimeString('pt-BR'),
    statements,
    success: res.success,
    timeMs: res.executionTimeMs,
    rowCount: res.rowCount,
    affectedRows: res.affectedRows,
    error: res.error
  };
}

/** Exceção durante a execução (conexão caída, IPC) no mesmo formato de um resultado com erro. */
export function failedResult(err: unknown, fallback: string): QueryResult {
  const error = (err instanceof Error && err.message) || fallback;
  return { success: false, columns: [], rows: [], rowCount: 0, executionTimeMs: 0, isQuery: false, error };
}

export type ResultTab = 'grid' | 'history' | 'explain' | 'tracer' | 'locks';

export type SortConfig = { column: string; direction: 'asc' | 'desc' } | null;

export interface CellContextMenuState {
  x: number;
  y: number;
  column: string;
  value: any;
  rowIndex: number;
}

export interface EditableTableState {
  name: string;
  columns: TableColumnInfo[];
  /** Como cada linha é localizada no UPDATE/DELETE: PK, pseudo-coluna ROWID/ctid ou todas as colunas (sem PK). */
  identity: 'pk' | 'rowid' | 'all-columns';
}
