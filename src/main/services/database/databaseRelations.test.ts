import { describe, expect, it, vi } from 'vitest';
import type { DatabaseConnectionConfig, QueryResult } from '../../../shared/types';
import type { DatabaseContext } from './databaseContext';
import { getSchemaRelations, listTablesWithColumn } from './databaseRelations';

const cfg = (type: DatabaseConnectionConfig['type']): DatabaseConnectionConfig => ({ id: 'c', name: 'c', type, host: 'h', port: 1, database: 'd', user: 'u' });

function makeCtx(answer: (sql: string) => Record<string, any>[] | Error) {
  const executeQuery = vi.fn(async (_cfg: unknown, sql: string, _max?: number, _binds?: unknown): Promise<QueryResult> => {
    const rows = answer(sql);
    const base = { columns: [], executionTimeMs: 1, isQuery: true };
    return rows instanceof Error ? { ...base, success: false, rows: [], rowCount: 0, error: rows.message } : { ...base, success: true, rows, rowCount: rows.length };
  });
  const ctx = { resolveConnectionConfig: (c: DatabaseConnectionConfig) => c, executeQuery, formatErrorMessage: async (e: any) => e.message } as unknown as DatabaseContext;
  return { ctx, executeQuery };
}

const oracleFk = (id: string, table: string, column: string, refTable: string, refColumn: string, refSchema = 'LOCAL') => ({
  ID: id, TABLE_NAME: table, COLUMN_NAME: column, REF_SCHEMA: refSchema, REF_TABLE: refTable, REF_COLUMN: refColumn
});

describe('getSchemaRelations', () => {
  it('Oracle: junta as colunas de cada chave, marca tabela de outro schema e lê a estimativa de linhas', async () => {
    const { ctx } = makeCtx((sql) => {
      if (sql.includes("CONSTRAINT_TYPE = 'P'")) return [{ TABLE_NAME: 'PCCLIENT', COLUMN_NAME: 'CODCLI' }];
      if (sql.includes("CONSTRAINT_TYPE = 'R'")) {
        return [
          oracleFk('ITEM_FK', 'PCITEM', 'NUMPED', 'PCCAB', 'NUMPED'),
          oracleFk('ITEM_FK', 'PCITEM', 'NUMSEQ', 'PCCAB', 'NUMSEQ'),
          oracleFk('PROD_FK', 'PCITEM', 'CODPROD', 'PRODUTO', 'ID', 'OUTRO')
        ];
      }
      return [{ SCHEMA_NAME: 'LOCAL', TABLE_NAME: 'PCCLIENT', ROW_ESTIMATE: 59 }, { SCHEMA_NAME: 'LOCAL', TABLE_NAME: 'PCITEM', ROW_ESTIMATE: null }];
    });
    const r = await getSchemaRelations(ctx, cfg('oracle'));
    expect(r).toEqual({
      success: true,
      schema: 'LOCAL',
      keys: [{ table: 'PCCLIENT', column: 'CODCLI' }],
      foreignKeys: [
        { name: 'ITEM_FK', table: 'PCITEM', columns: ['NUMPED', 'NUMSEQ'], refTable: 'PCCAB', refColumns: ['NUMPED', 'NUMSEQ'] },
        { name: 'PROD_FK', table: 'PCITEM', columns: ['CODPROD'], refTable: 'OUTRO.PRODUTO', refColumns: ['ID'] }
      ],
      rowEstimates: { PCCLIENT: 59, PCITEM: null }
    });
  });

  it('PostgreSQL: estimativa em texto vira número e -1 (nunca analisada) vira desconhecida', async () => {
    const { ctx } = makeCtx((sql) => {
      if (sql.includes('reltuples')) return [{ schema_name: null, table_name: 'public.a', row_estimate: '12' }, { schema_name: null, table_name: 'public.b', row_estimate: -1 }];
      return sql.includes("contype = 'p'") ? [{ table_name: 'public.a', column_name: 'id' }] : [];
    });
    const r = await getSchemaRelations(ctx, cfg('postgres'));
    expect(r.schema).toBeUndefined();
    expect(r.rowEstimates).toEqual({ 'public.a': 12, 'public.b': null });
  });

  it('MySQL: chaves de mesmo nome em tabelas diferentes não se misturam', async () => {
    const fk = (table: string) => ({ id: 'fk_1', table_name: table, column_name: 'cliente_id', ref_schema: 'loja', ref_table: 'cliente', ref_column: 'id' });
    const { ctx } = makeCtx((sql) => {
      if (sql.includes('REFERENCED_TABLE_NAME IS NOT NULL')) return [fk('pedido'), fk('nota')];
      return sql.includes('TABLE_ROWS') ? [{ schema_name: 'loja', table_name: 'pedido', row_estimate: 3 }] : [];
    });
    const r = await getSchemaRelations(ctx, cfg('mysql'));
    expect(r.foreignKeys.map((f) => [f.table, f.refTable, f.columns.length])).toEqual([['pedido', 'cliente', 1], ['nota', 'cliente', 1]]);
  });

  it('falha no catálogo volta como erro, sem lançar', async () => {
    const { ctx } = makeCtx(() => new Error('ORA-00942: table or view does not exist'));
    expect(await getSchemaRelations(ctx, cfg('oracle'))).toEqual({
      success: false, error: 'ORA-00942: table or view does not exist', keys: [], foreignKeys: [], rowEstimates: {}
    });
  });
});

describe('listTablesWithColumn', () => {
  it.each(['oracle', 'postgres', 'mysql'] as const)('%s: o nome da coluna vai como parâmetro, nunca no texto do SQL', async (type) => {
    const { ctx, executeQuery } = makeCtx(() => [{ TABLE_NAME: 'PCPEDC' }, { TABLE_NAME: 'PCMOV' }]);
    const column = "X' OR 1=1 --";
    expect(await listTablesWithColumn(ctx, cfg(type), column)).toEqual({ tables: ['PCPEDC', 'PCMOV'] });
    const [, sql, , binds] = executeQuery.mock.calls[0];
    expect(sql).not.toContain('OR 1=1');
    expect(binds).toEqual({ c: column });
  });

  it('falha volta como erro', async () => {
    const { ctx } = makeCtx(() => new Error('sem conexão'));
    expect(await listTablesWithColumn(ctx, cfg('oracle'), 'CODCLI')).toEqual({ tables: [], error: 'sem conexão' });
  });
});
