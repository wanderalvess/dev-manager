import type { DbCompareSideName } from './databaseCompareTypes';
import type { DatabaseConnectionConfig } from './types';

/** O que a comparação de estrutura olha em cada tabela. */
export type DbStructurePart = 'columns' | 'defaults' | 'primaryKey' | 'indexes';

export interface DbStructureRequest {
  source: DatabaseConnectionConfig;
  target: DatabaseConnectionConfig;
}

export interface DbStructureDiff {
  table: string;
  parts: DbStructurePart[];
}

/** Parte que um dos bancos não conseguiu informar: as outras valem, e a tela avisa qual ficou de fora. */
export interface DbStructureSkipped {
  part: DbStructurePart;
  side: DbCompareSideName;
  error: string;
}

export interface DbStructureResult {
  success: boolean;
  error?: string;
  /** Lado que falhou, quando a falha é de um só. */
  side?: DbCompareSideName;
  executionTimeMs: number;
  equal: number;
  different: DbStructureDiff[];
  onlySource: string[];
  onlyTarget: string[];
  skipped: DbStructureSkipped[];
}
