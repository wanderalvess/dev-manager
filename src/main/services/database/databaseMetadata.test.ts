import { describe, expect, it, vi } from 'vitest';
import type { DatabaseConnectionConfig, QueryResult } from '../../../shared/types';
import type { DatabaseContext } from './databaseContext';
import { getTableColumns } from './databaseMetadata';

describe('getTableColumns', () => {
  it('tabela larga vem com todas as colunas (PCPRODUT tem 802)', async () => {
    const all = Array.from({ length: 802 }, (_, i) => ({ COLUMN_NAME: `C${i}`, DATA_TYPE: 'VARCHAR2', DATA_LENGTH: 10, NULLABLE: 'Y', IS_PK: i === 801 ? 'Y' : 'N' }));
    const executeQuery = vi.fn(async (_c: unknown, _sql: string, maxRows = 200): Promise<QueryResult> => {
      const rows = all.slice(0, maxRows);
      return { success: true, columns: [], rows, rowCount: rows.length, executionTimeMs: 1, isQuery: true };
    });
    const config = { type: 'oracle' } as DatabaseConnectionConfig;
    const { columns } = await getTableColumns({ executeQuery } as unknown as DatabaseContext, config, 'PCPRODUT');
    expect(columns).toHaveLength(802);
    expect(columns.at(-1)).toMatchObject({ name: 'C801', isPrimaryKey: true });
  });
});
