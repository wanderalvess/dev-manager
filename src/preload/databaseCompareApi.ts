import { ipcRenderer } from 'electron';
import type { DbCompareRequest, DbCompareResult } from '../shared/databaseCompareTypes';
import type { DbStructureRequest, DbStructureResult } from '../shared/databaseStructureTypes';

/** Comparação de tabelas e de estrutura entre duas conexões, isolada para não crescer o index.ts. */
export const databaseCompareApi = {
  compareDbTables: (request: DbCompareRequest): Promise<DbCompareResult> => ipcRenderer.invoke('db:compare-tables', request),
  compareDbStructure: (request: DbStructureRequest): Promise<DbStructureResult> => ipcRenderer.invoke('db:compare-structure', request)
};
