import { ipcRenderer } from 'electron';
import type { DatabaseConnectionConfig } from '../shared/types';
import type { DbImportBatch, DbImportBatchResult } from '../shared/databaseImportTypes';
import type { DbLocksResult } from '../shared/databaseLockTypes';
import type { DbCodeSearchRequest, DbCodeSearchResult, DbInvalidObjectsResult, DbObjectRef, DbRecompileResult } from '../shared/databaseCodeTypes';

/** Busca no código do banco, objetos inválidos, travas e importação, isolados para não crescer o index.ts. */
export const databaseCodeApi = {
  searchDbCode: (config: DatabaseConnectionConfig, request: DbCodeSearchRequest): Promise<DbCodeSearchResult> => ipcRenderer.invoke('db:search-code', config, request),
  listInvalidDbObjects: (config: DatabaseConnectionConfig): Promise<DbInvalidObjectsResult> => ipcRenderer.invoke('db:list-invalid-objects', config),
  recompileDbObject: (config: DatabaseConnectionConfig, ref: DbObjectRef): Promise<DbRecompileResult> => ipcRenderer.invoke('db:recompile-object', config, ref),
  listDbLocks: (config: DatabaseConnectionConfig): Promise<DbLocksResult> => ipcRenderer.invoke('db:list-locks', config),
  insertDbSessionRows: (sessionId: string, batch: DbImportBatch): Promise<DbImportBatchResult> => ipcRenderer.invoke('db:session-insert-rows', sessionId, batch)
};
