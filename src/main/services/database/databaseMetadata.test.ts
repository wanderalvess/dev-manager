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

  it('aceita espaço, acento e # no nome, e tira o que fecharia as aspas', async () => {
    const executeQuery = vi.fn().mockResolvedValue({ success: true, rows: [] });
    const ctx = { executeQuery } as unknown as DatabaseContext;
    await getTableColumns(ctx, { type: 'postgres' } as DatabaseConnectionConfig, 'public.Pedido Praça#');
    expect(executeQuery.mock.calls[0][1]).toContain("LOWER('Pedido Praça#')");
    await getTableColumns(ctx, { type: 'postgres' } as DatabaseConnectionConfig, "x'; DROP TABLE y; --");
    expect(executeQuery.mock.calls[1][1]).toContain("LOWER('x DROP TABLE y --')");
    await getTableColumns(ctx, { type: 'mysql' } as DatabaseConnectionConfig, 'a`b\\ c');
    expect(executeQuery.mock.calls[2][1]).toBe('SHOW FULL COLUMNS FROM `ab c`');
  });
});
