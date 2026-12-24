import { ipcRenderer } from 'electron';
import type { DbCompareRequest, DbCompareResult } from '../shared/databaseCompareTypes';

/** Comparação de tabelas entre duas conexões, isolada para não crescer o index.ts. */
export const databaseCompareApi = {
  compareDbTables: (request: DbCompareRequest): Promise<DbCompareResult> => ipcRenderer.invoke('db:compare-tables', request)
};
