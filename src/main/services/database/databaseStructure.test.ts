import { describe, expect, it, vi } from 'vitest';
import { classifySqlStatement } from '../../../shared/sqlStatementUtils';
import type { DatabaseConnectionConfig, QueryResult } from '../../../shared/types';
import type { DatabaseContext } from './databaseContext';
import { compareStructure } from './databaseStructure';

type Row = Record<string, any>;
type Part = 'tables' | 'columns' | 'primaryKey' | 'indexes' | 'defaults';
type Side = Partial<Record<Part, Row[] | string>>;

const conn = (id: string, type: DatabaseConnectionConfig['type'] = 'oracle'): DatabaseConnectionConfig => ({ id, name: id, type, host: 'h', port: 1, database: 'd', user: 'u' });
const partOf = (sql: string): Part =>
  /DATA_DEFAULT/.test(sql) ? 'defaults' : /USER_INDEXES|pg_index|<> 'PRIMARY'/.test(sql) ? 'indexes' : /USER_CONSTRAINTS|pg_constraint|= 'PRIMARY'/.test(sql) ? 'primaryKey' : /USER_TAB_COLUMNS|pg_attribute|information_schema\.COLUMNS/.test(sql) ? 'columns' : 'tables';

/** Um catálogo falso por conexão; texto no lugar das linhas é a falha daquela consulta. */
function setup(sides: Record<string, Side>) {
  const sent: string[] = [];
  const executeQuery = vi.fn(async (config: DatabaseConnectionConfig, sql: string): Promise<QueryResult> => {
    sent.push(sql);
    const answer = sides[config.id][partOf(sql)] ?? [];
    const base = { columns: [], rowCount: 0, executionTimeMs: 1, isQuery: true };
    return typeof answer === 'string' ? { ...base, success: false, rows: [], error: answer } : { ...base, success: true, rows: answer };
  });
  const ctx = { resolveConnectionConfig: (c: DatabaseConnectionConfig) => c, executeQuery, formatErrorMessage: async (e: any) => e.message } as unknown as DatabaseContext;
  return { ctx, sent };
}

const tables = (...names: string[]): Row[] => names.map((TABLE_NAME) => ({ TABLE_NAME }));
const sig = (entries: Record<string, unknown>): Row[] => Object.entries(entries).map(([TABLE_NAME, SIG]) => ({ TABLE_NAME, SIG }));

describe('compareStructure', () => {
  it('separa o que só um lado tem, o que muda e em quê, e conta as iguais', async () => {
    const { ctx, sent } = setup({
      a: { tables: tables('PCB', 'PCA', 'PCC', 'PCNOVA'), columns: sig({ PCA: 1, PCB: 2, PCC: 3, PCNOVA: 4 }), primaryKey: sig({ PCA: 9 }), indexes: sig({ PCB: 5 }) },
      b: { tables: tables('PCA', 'PCB', 'PCC', 'PCVELHA'), columns: sig({ PCA: 1, PCB: 20, PCC: 3 }), indexes: sig({ PCB: 6 }) }
    });
    const r = await compareStructure(ctx, { source: conn('a'), target: conn('b') });
    expect(r).toMatchObject({ success: true, equal: 1, onlySource: ['PCNOVA'], onlyTarget: ['PCVELHA'], skipped: [] });
    expect(r.different).toEqual([{ table: 'PCA', parts: ['primaryKey'] }, { table: 'PCB', parts: ['columns', 'indexes'] }]);
    for (const sql of sent) expect(classifySqlStatement(sql)).toBe('select');
  });

  it('lê o catálogo com pelo menos 5 minutos de limite, e respeita um limite maior', async () => {
    const { ctx } = setup({ a: { tables: tables('PCA') }, b: { tables: tables('PCA') } });
    await compareStructure(ctx, { source: conn('a'), target: { ...conn('b'), queryTimeoutSeconds: 900 } });
    const limits = vi.mocked(ctx.executeQuery).mock.calls.map(([config]) => `${config.id}:${config.queryTimeoutSeconds}`);
    expect([...new Set(limits)].sort()).toEqual(['a:300', 'b:900']);
  });

  it('valor padrão no Oracle: espaço, NULL escrito e número da sequence não contam', async () => {
    const row = (TABLE_NAME: string, COLUMN_NAME: string, DEFAULT_VALUE: string | null) => ({ TABLE_NAME, COLUMN_NAME, DEFAULT_VALUE });
    const base = { tables: tables('PCA', 'PCB'), columns: sig({ PCA: 1, PCB: 2 }) };
    const { ctx } = setup({
      a: { ...base, defaults: [row('PCA', 'X', "'S' \n"), row('PCA', 'Y', 'NULL'), row('PCA', 'ID', '"ERP"."ISEQ$$_111".nextval'), row('PCB', 'Z', '0')] },
      b: { ...base, defaults: [row('PCA', 'ID', '"OUTRO"."ISEQ$$_222".nextval'), row('PCA', 'X', "'S'"), row('PCB', 'Z', '1')] }
    });
    expect((await compareStructure(ctx, { source: conn('a'), target: conn('b') })).different).toEqual([{ table: 'PCB', parts: ['defaults'] }]);
  });

  it('parte que um banco não informa fica de fora com aviso, sem virar diferença', async () => {
    const base = { tables: tables('PCA'), columns: sig({ PCA: 1 }) };
    const { ctx } = setup({ a: { ...base, indexes: sig({ PCA: 5 }) }, b: { ...base, indexes: 'ORA-01555' } });
    const r = await compareStructure(ctx, { source: conn('a'), target: conn('b') });
    expect(r).toMatchObject({ success: true, equal: 1, different: [], skipped: [{ part: 'indexes', side: 'target', error: 'ORA-01555' }] });
  });

  it('sem as colunas não há comparação: diz de que lado foi a falha', async () => {
    const { ctx } = setup({ a: { tables: tables('PCA'), columns: sig({ PCA: 1 }) }, b: { tables: tables('PCA'), columns: 'ORA-12170' } });
    expect(await compareStructure(ctx, { source: conn('a'), target: conn('b') })).toMatchObject({ success: false, side: 'target', error: 'ORA-12170' });
  });

  it('ignora o que o próprio Oracle cria, e recusa bancos de tipos diferentes', async () => {
    const { ctx, sent } = setup({ a: { tables: tables('PCA', 'BIN$abc', 'MLOG$_PCA'), columns: sig({ PCA: 1 }) }, b: { tables: tables('PCA'), columns: sig({ PCA: 1 }) } });
    expect(await compareStructure(ctx, { source: conn('a'), target: conn('b') })).toMatchObject({ equal: 1, onlySource: [] });
    sent.length = 0;
    expect((await compareStructure(ctx, { source: conn('a'), target: conn('b', 'postgres') })).error).toMatch(/mesmo tipo/);
    expect(sent).toEqual([]);
  });

  it.each(['postgres', 'mysql'] as const)('%s: quatro leituras por lado, com os nomes em minúsculas', async (type) => {
    const side = { tables: [{ table_name: 'public.a' }], columns: [{ table_name: 'public.a', sig: 'x' }] };
    const { ctx, sent } = setup({ a: side, b: { ...side, columns: [{ table_name: 'public.a', sig: 'y' }] } });
    const r = await compareStructure(ctx, { source: conn('a', type), target: conn('b', type) });
    expect(r.different).toEqual([{ table: 'public.a', parts: ['columns'] }]);
    expect(sent).toHaveLength(8);
    for (const sql of sent) expect(classifySqlStatement(sql)).toBe('select');
  });
});
