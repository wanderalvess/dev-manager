import { describe, expect, it, vi } from 'vitest';
import type { DbCompareRequest } from '../../../shared/databaseCompareTypes';
import type { DatabaseConnectionConfig, QueryResult } from '../../../shared/types';
import { classifySqlStatement } from '../../../shared/sqlStatementUtils';
import type { DatabaseContext } from './databaseContext';
import { MAX_COMPARE_ROWS, compareTables } from './databaseCompare';

type Row = Record<string, any>;
interface Side { columns: Row[]; rows: Row[]; count?: number; error?: string }

const conn = (id: string, type: DatabaseConnectionConfig['type'] = 'oracle'): DatabaseConnectionConfig => ({ id, name: id, type, host: 'h', port: 1, database: 'd', user: 'u' });
const col = (COLUMN_NAME: string, DATA_TYPE = 'VARCHAR2', IS_PK = 'N', extra: Row = {}) => ({ COLUMN_NAME, DATA_TYPE, DATA_LENGTH: 40, NULLABLE: 'Y', IS_PK, ...extra });
const PARAM = [col('NOME', 'VARCHAR2', 'Y'), col('CODFILIAL', 'VARCHAR2', 'Y'), col('VALOR')];

/** Dois bancos falsos, um por conexão; cada consulta cai em colunas, contagem ou dados. */
function setup(sides: Record<string, Side>) {
  const sql: Record<string, string[]> = Object.fromEntries(Object.keys(sides).map((id) => [id, []]));
  const executeQuery = vi.fn(async (config: DatabaseConnectionConfig, text: string, maxRows = 200): Promise<QueryResult> => {
    const side = sides[config.id];
    const answer = (rows: Row[]): QueryResult => ({ success: true, columns: [], rows: rows.slice(0, maxRows), rowCount: rows.length, executionTimeMs: 1, isQuery: true, truncated: rows.length > maxRows });
    if (/USER_TAB_COLS|information_schema|SHOW FULL/i.test(text)) return answer(side.columns);
    sql[config.id].push(text);
    if (side.error) return { ...answer([]), success: false, error: side.error };
    return /COUNT\(\*\)/.test(text) ? answer([{ QT: side.count ?? side.rows.length }]) : answer(side.rows);
  });
  const ctx = { resolveConnectionConfig: (c: DatabaseConnectionConfig) => c, executeQuery, formatErrorMessage: async (e: any) => e.message } as unknown as DatabaseContext;
  return { ctx, sql, executeQuery };
}

const request = (extra: Partial<DbCompareRequest> = {}): DbCompareRequest => ({
  table: 'PCPARAMFILIAL', source: { connection: conn('a'), fixed: {} }, target: { connection: conn('b'), fixed: {} }, ...extra
});
const side = (rows: Row[], extra: Partial<Side> = {}): Side => ({ columns: PARAM, rows, ...extra });

describe('compareTables', () => {
  it('casa pela chave primária e só envia leitura aos dois bancos', async () => {
    const { ctx, sql } = setup({
      a: side([{ NOME: 'X', CODFILIAL: '1', VALOR: 'S' }, { NOME: 'Y', CODFILIAL: '1', VALOR: null }]),
      b: side([{ NOME: 'X', CODFILIAL: '1', VALOR: 'N' }, { NOME: 'Z', CODFILIAL: '1', VALOR: 'S' }])
    });
    const read = vi.fn();
    const r = await compareTables(ctx, request(), read);
    expect(r).toMatchObject({ success: true, keyColumns: ['NOME', 'CODFILIAL'], matchColumns: ['NOME', 'CODFILIAL'], equal: 0 });
    expect(r.different).toEqual([{ key: ['X', '1'], changes: [{ column: 'VALOR', source: 'S', target: 'N' }] }]);
    // Linha que falta no destino vai sem os vazios; a que falta na origem, só com a chave
    expect(r.onlySource).toEqual([{ NOME: 'Y', CODFILIAL: '1' }]);
    expect(r.onlyTarget).toEqual([{ NOME: 'Z', CODFILIAL: '1' }]);
    expect(r.pair).toBeUndefined();
    for (const text of [...sql.a, ...sql.b]) expect(classifySqlStatement(text)).toBe('select');
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('filial 1 aqui e 2 lá: cada lado filtra a sua, e as linhas casam pelo resto da chave', async () => {
    const { ctx, sql } = setup({ a: side([{ NOME: 'X', CODFILIAL: '1', VALOR: 'S' }]), b: side([{ NOME: 'X', CODFILIAL: '2', VALOR: 'S' }]) });
    const r = await compareTables(ctx, request({ source: { connection: conn('a'), fixed: { CODFILIAL: '1' } }, target: { connection: conn('b'), fixed: { CODFILIAL: '2' } } }));
    expect(r).toMatchObject({ success: true, matchColumns: ['NOME'], equal: 1, different: [] });
    expect(sql.a[1]).toContain("WHERE CODFILIAL = '1'");
    expect(sql.b[1]).toContain("WHERE CODFILIAL = '2'");
  });

  it('valor preenchido só na origem vale também para o destino', async () => {
    const { ctx, sql } = setup({ a: side([]), b: side([]) });
    await compareTables(ctx, request({ source: { connection: conn('a'), fixed: { CODFILIAL: '1' } } }));
    expect(sql.b[1]).toContain("CODFILIAL = '1'");
  });

  it('chave inteira fixada compara um registro e devolve a linha dos dois lados', async () => {
    const { ctx } = setup({ a: side([{ NOME: 'X', CODFILIAL: '1', VALOR: 'S' }]), b: side([]) });
    const r = await compareTables(ctx, request({ source: { connection: conn('a'), fixed: { NOME: 'X', CODFILIAL: '1' } } }));
    expect(r.pair).toEqual({ source: { NOME: 'X', CODFILIAL: '1', VALOR: 'S' }, target: null });
    expect(r.onlySource).toHaveLength(1);
  });

  it('recusa comparar o lado com ele mesmo, mas aceita duas filiais da mesma conexão', async () => {
    const { ctx } = setup({ a: side([]) });
    const same = (target: Record<string, string>) => compareTables(ctx, request({ source: { connection: conn('a'), fixed: { CODFILIAL: '1' } }, target: { connection: conn('a'), fixed: target } }));
    expect(await same({ CODFILIAL: '1' })).toMatchObject({ success: false, reason: 'invalid' });
    expect(await same({ CODFILIAL: '2' })).toMatchObject({ success: true });
  });

  it('sem chave primária pede as colunas; com elas repetidas, não compara', async () => {
    const columns = [col('CODIGO'), col('VALOR')];
    const repeated = [{ CODIGO: '1', VALOR: 'S' }, { CODIGO: '1', VALOR: 'N' }];
    const { ctx } = setup({ a: { columns, rows: [repeated[0]] }, b: { columns, rows: repeated } });
    const none = await compareTables(ctx, request());
    expect(none).toMatchObject({ success: false, reason: 'needs-key' });
    expect(none.columns.map((c) => c.name)).toEqual(['CODIGO', 'VALOR']);
    const chosen = await compareTables(ctx, request({ keyColumns: ['CODIGO'] }));
    expect(chosen).toMatchObject({ success: false, reason: 'duplicate-key', side: 'target', different: [] });
    expect(chosen.error).toContain('CODIGO = 1');
  });

  it('colunas de um lado só ou binárias ficam de fora e são listadas', async () => {
    const { ctx, sql } = setup({
      a: { columns: [...PARAM, col('NOVA'), col('FOTO', 'BLOB'), col('OBS', 'NCLOB')], rows: [{ NOME: 'X', CODFILIAL: '1', VALOR: 'S', NOVA: '1' }] },
      b: { columns: [...PARAM, col('ANTIGA'), col('FOTO', 'BLOB'), col('OBS', 'NCLOB')], rows: [{ NOME: 'X', CODFILIAL: '1', VALOR: 'S', ANTIGA: '9' }] }
    });
    const r = await compareTables(ctx, request());
    expect(r).toMatchObject({ success: true, equal: 1, onlyInSource: ['NOVA'], onlyInTarget: ['ANTIGA'], skipped: ['FOTO', 'OBS'] });
    expect(sql.a[1]).not.toMatch(/NOVA|FOTO|OBS/);
  });

  it('acima do limite não lê a tabela nem devolve resultado parcial', async () => {
    const { ctx, sql } = setup({ a: side([]), b: side([], { count: MAX_COMPARE_ROWS + 1 }) });
    const r = await compareTables(ctx, request());
    expect(r).toMatchObject({ success: false, reason: 'too-many-rows', side: 'target', equal: 0, different: [] });
    expect(sql.b).toHaveLength(1);
    expect(sql.b[0]).toContain(`ROWNUM <= ${MAX_COMPARE_ROWS + 1}`);
  });

  it('tabela larga tem limite menor', async () => {
    const columns = [col('ID', 'NUMBER', 'Y'), ...Array.from({ length: 799 }, (_, i) => col(`C${i}`))];
    const { ctx } = setup({ a: { columns, rows: [], count: 2501 }, b: { columns, rows: [] } });
    expect(await compareTables(ctx, request())).toMatchObject({ reason: 'too-many-rows', side: 'source', error: expect.stringContaining('2.500 linhas') });
  });

  it('diz qual lado falhou e quando a tabela não existe no destino', async () => {
    const broken = setup({ a: side([]), b: side([], { error: 'ORA-12170: timeout' }) });
    expect(await compareTables(broken.ctx, request())).toMatchObject({ success: false, reason: 'read-failed', side: 'target', error: 'ORA-12170: timeout' });
    const missing = setup({ a: side([]), b: { columns: [], rows: [] } });
    expect(await compareTables(missing.ctx, request())).toMatchObject({ success: false, reason: 'table-missing', side: 'target' });
  });

  it('número longo do Oracle vem como texto, para não perder dígitos', async () => {
    const columns = [col('ID', 'NUMBER', 'Y', { DATA_PRECISION: 10 }), col('LONGO', 'NUMBER', 'N', { DATA_PRECISION: 22, DATA_SCALE: 6 }), col('LIVRE', 'NUMBER')];
    const { ctx, sql } = setup({ a: { columns, rows: [{ ID: 1, LONGO: '.5', LIVRE: null }] }, b: { columns, rows: [{ ID: 1, LONGO: '-.25', LIVRE: null }] } });
    const r = await compareTables(ctx, request());
    expect(r.different[0].changes).toEqual([{ column: 'LONGO', source: '0.5', target: '-0.25' }]);
    expect(sql.a[1]).toMatch(/^SELECT ID, TO_CHAR\(LONGO, 'TM9', .+\) AS LONGO, TO_CHAR\(LIVRE, 'TM9', .+\) AS LIVRE FROM/);
  });

  it('filtros: escapa o texto, confere o tipo e recusa coluna que não existe', async () => {
    const columns = [col('ID', 'NUMBER', 'Y', { DATA_PRECISION: 10 }), col('NOME'), col('DATA', 'DATE')];
    const { ctx, sql } = setup({ a: { columns, rows: [] }, b: { columns, rows: [] } });
    const run = (column: string, operator: any, value: string) => compareTables(ctx, request({ filters: [{ column, operator, value }] }));
    await run('NOME', 'contains', "d'água_1' OR 1=1 --");
    expect(sql.a[1]).toContain("UPPER(NOME) LIKE UPPER('%d''água!_1'' OR 1=1 --%') ESCAPE '!'");
    await run('DATA', '>=', '05/03/2026');
    expect(sql.a[3]).toContain("DATA >= TO_DATE('2026-03-05', 'YYYY-MM-DD')");
    expect(await run('ID', '=', '1 OR 1=1')).toMatchObject({ reason: 'invalid', error: expect.stringContaining('não é um número') });
    expect(await run('DATA', '=', 'ontem')).toMatchObject({ reason: 'invalid', error: expect.stringContaining('não é uma data') });
    expect(await run('ID', 'contains', '1')).toMatchObject({ reason: 'invalid' });
    expect(await run('NOME', 'OR 1=1 --', '1')).toMatchObject({ reason: 'invalid' });
    expect(await run('SENHA', '=', '1')).toMatchObject({ reason: 'invalid', error: expect.stringContaining('SENHA') });
    expect(sql.a).toHaveLength(4);
  });

  it('PostgreSQL limita a contagem com LIMIT; tipos de banco diferentes são recusados', async () => {
    const columns = [{ column_name: 'id', data_type: 'integer', is_nullable: 'NO', is_pk: 'YES' }];
    const { ctx, sql } = setup({ a: { columns, rows: [] }, b: { columns, rows: [] } });
    const pg = { table: 'public.cliente', source: { connection: conn('a', 'postgres'), fixed: {} }, target: { connection: conn('b', 'postgres'), fixed: {} } };
    expect(await compareTables(ctx, pg)).toMatchObject({ success: true, keyColumns: ['id'] });
    expect(sql.a[0]).toContain(`FROM public.cliente LIMIT ${MAX_COMPARE_ROWS + 1}`);
    expect(await compareTables(ctx, { ...pg, target: { connection: conn('b', 'mysql'), fixed: {} } })).toMatchObject({ success: false, reason: 'invalid' });
  });
});
