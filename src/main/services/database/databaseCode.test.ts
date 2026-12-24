import { describe, expect, it, vi } from 'vitest';
import type { DatabaseConnectionConfig, QueryResult } from '../../../shared/types';
import { interpolateSqlBinds } from '../../utils/databaseSqlUtils';
import { listInvalidObjects, MAX_CODE_LINES, recompileObject, searchCode } from './databaseCode';
import type { DatabaseContext } from './databaseContext';

const cfg = (type: DatabaseConnectionConfig['type']): DatabaseConnectionConfig => ({ id: 'c', name: 'c', type, host: 'h', port: 1, database: 'd', user: 'u' });
const ok = (rows: Record<string, unknown>[], extra: Partial<QueryResult> = {}): QueryResult => ({ success: true, columns: [], rows, rowCount: rows.length, executionTimeMs: 1, isQuery: true, ...extra });
const failed = (error: string, extra: Partial<QueryResult> = {}): QueryResult => ({ ...ok([]), success: false, error, ...extra });

type Answer = QueryResult | ((sql: string, binds?: Record<string, unknown>) => QueryResult);
/** Contexto simulado: o primeiro trecho que casa com o SQL responde. */
function makeCtx(answers: Record<string, Answer>) {
  const executeQuery = vi.fn(async (_config: unknown, sql: string, _max?: number, binds?: Record<string, unknown>) => {
    const hit = Object.entries(answers).find(([part]) => sql.includes(part))?.[1] ?? ok([]);
    return typeof hit === 'function' ? hit(sql, binds) : hit;
  });
  const ctx = { executeQuery, resolveConnectionConfig: (c: unknown) => c, formatErrorMessage: async (e: Error) => e.message } as unknown as DatabaseContext;
  return { ctx, executeQuery };
}

describe('searchCode no Oracle', () => {
  const answers: Record<string, Answer> = {
    'LINE = 1': ok([{ N: 3 }]),
    'FROM USER_VIEWS': ok([{ VIEW_NAME: 'VW_PEDIDO', TEXT: 'SELECT NUMPED\nFROM PCPEDC\nWHERE 1 = 1' }, { VIEW_NAME: 'VW_OUTRA', TEXT: 'SELECT 1 FROM DUAL' }]),
    'FROM USER_SOURCE WHERE UPPER': ok([
      { TYPE: 'PACKAGE BODY', NAME: 'PKG_VENDA', LINE: 10, TEXT: '  SELECT * FROM PCPEDC;\n' },
      { TYPE: 'PACKAGE BODY', NAME: 'PKG_VENDA', LINE: 40, TEXT: '  UPDATE PCPEDCX SET A = 1;\n' },
      { TYPE: 'TRIGGER', NAME: 'TRG_PED', LINE: 2, TEXT: 'BEFORE INSERT ON PCPEDC\n' }
    ])
  };

  it('junta código e views, agrupado por objeto, com o número das linhas', async () => {
    const { ctx } = makeCtx(answers);
    const res = await searchCode(ctx, cfg('oracle'), { text: ' pcpedc ', wholeWord: false });
    expect(res.objects.map((o) => [o.type, o.name, o.lines.map((l) => l.line)])).toEqual([
      ['PACKAGE BODY', 'PKG_VENDA', [10, 40]],
      ['TRIGGER', 'TRG_PED', [2]],
      ['VIEW', 'VW_PEDIDO', [2]]
    ]);
    expect(res).toMatchObject({ success: true, totalLines: 4, truncated: false, wrapped: 3 });
  });

  it('palavra inteira tira as linhas que só têm um nome maior', async () => {
    const { ctx } = makeCtx(answers);
    const res = await searchCode(ctx, cfg('oracle'), { text: 'PCPEDC', wholeWord: true });
    expect(res.objects.find((o) => o.name === 'PKG_VENDA')?.lines.map((l) => l.line)).toEqual([10]);
  });

  it('o texto vai como bind, com % e _ valendo como texto, e a busca tem limite', async () => {
    const { ctx, executeQuery } = makeCtx(answers);
    await searchCode(ctx, cfg('oracle'), { text: "50%_x'", wholeWord: false });
    const [, sql, max, binds] = executeQuery.mock.calls[0];
    expect(sql).not.toContain('50%');
    expect(binds).toEqual({ t: "%50!%!_x'%" });
    expect(max).toBe(MAX_CODE_LINES);
  });

  it('avisa que cortou, recusa texto curto e devolve o erro do banco', async () => {
    const cut = makeCtx({ ...answers, 'FROM USER_SOURCE WHERE UPPER': ok([], { truncated: true }) });
    expect((await searchCode(cut.ctx, cfg('oracle'), { text: 'pc', wholeWord: false })).truncated).toBe(true);
    const short = makeCtx(answers);
    expect((await searchCode(short.ctx, cfg('oracle'), { text: ' p ', wholeWord: false })).error).toMatch(/ao menos 2/);
    expect(short.executeQuery).not.toHaveBeenCalled();
    const down = makeCtx({ 'FROM USER_SOURCE WHERE UPPER': failed('NJS-500: conexão caiu') });
    expect(await searchCode(down.ctx, cfg('oracle'), { text: 'pcpedc', wholeWord: false })).toMatchObject({ success: false, error: 'NJS-500: conexão caiu' });
  });
});

describe('searchCode em PostgreSQL e MySQL', () => {
  it('separa as linhas do corpo que o banco devolve inteiro', async () => {
    const { ctx } = makeCtx({ pg_proc: ok([{ name: 'public.fn_total', type: 'FUNCTION', code: '\nBEGIN\n  SELECT 1 FROM pedido;\nEND' }]) });
    const res = await searchCode(ctx, cfg('postgres'), { text: 'pedido', wholeWord: true });
    expect(res.objects).toEqual([{ name: 'public.fn_total', type: 'FUNCTION', lines: [{ line: 3, text: '  SELECT 1 FROM pedido;' }] }]);
  });

  it('no MySQL, barra invertida antes de aspa não fecha o texto', async () => {
    const { ctx, executeQuery } = makeCtx({});
    await searchCode(ctx, cfg('mysql'), { text: "\\' OR 1=1", wholeWord: false });
    const [, sql, , binds] = executeQuery.mock.calls[0];
    expect(interpolateSqlBinds(sql, binds)).toContain("UPPER('%\\\\'' OR 1=1%')");
  });
});

describe('objetos inválidos', () => {
  const invalid = ok([{ OBJECT_NAME: 'A_SEM_ERRO', OBJECT_TYPE: 'VIEW' }, { OBJECT_NAME: 'PKG_A', OBJECT_TYPE: 'PACKAGE BODY' }]);
  const errors = ok([{ NAME: 'PKG_A', TYPE: 'PACKAGE BODY', LINE: 8, POSITION: 3, TEXT: "PLS-00201: identifier 'X' must be declared\n" }]);

  it('traz o erro de cada um, e quem tem erro guardado vem primeiro', async () => {
    const { ctx } = makeCtx({ USER_ERRORS: errors, USER_OBJECTS: invalid });
    expect((await listInvalidObjects(ctx, cfg('oracle'))).objects).toEqual([
      { name: 'PKG_A', type: 'PACKAGE BODY', errors: [{ line: 8, position: 3, text: "PLS-00201: identifier 'X' must be declared" }] },
      { name: 'A_SEM_ERRO', type: 'VIEW', errors: [] }
    ]);
  });

  it('PostgreSQL e MySQL não têm esse estado, e nada é consultado', async () => {
    const { ctx, executeQuery } = makeCtx({});
    expect(await listInvalidObjects(ctx, cfg('postgres'))).toEqual({ success: true, supported: false, objects: [] });
    expect(executeQuery).not.toHaveBeenCalled();
  });
});

describe('recompileObject', () => {
  it('recompila, audita só o ALTER e diz como o objeto ficou', async () => {
    let status = 'INVALID';
    const { ctx, executeQuery } = makeCtx({
      'SELECT STATUS': () => ok([{ STATUS: status }]),
      ALTER: () => {
        status = 'VALID';
        return ok([], { isQuery: false });
      }
    });
    const audit = vi.fn();
    expect(await recompileObject(ctx, cfg('oracle'), { name: 'PKG_A', type: 'PACKAGE BODY' }, audit)).toEqual({ success: true, valid: true, errors: [] });
    expect(executeQuery.mock.calls.map((c) => c[1]).filter((sql) => sql.startsWith('ALTER'))).toEqual(['ALTER PACKAGE "PKG_A" COMPILE BODY REUSE SETTINGS']);
    expect(audit).toHaveBeenCalledTimes(1);
  });

  it('continua inválido: devolve o erro novo', async () => {
    const { ctx } = makeCtx({ 'SELECT STATUS': ok([{ STATUS: 'INVALID' }]), USER_ERRORS: ok([{ LINE: 1, POSITION: 2, TEXT: 'ORA-00942' }]) });
    expect(await recompileObject(ctx, cfg('oracle'), { name: 'VW_B', type: 'VIEW' }, vi.fn())).toEqual({ success: true, valid: false, errors: [{ line: 1, position: 2, text: 'ORA-00942' }] });
  });

  it('nome que não está no catálogo, tipo sem recompilação e outro banco não viram comando', async () => {
    const { ctx, executeQuery } = makeCtx({});
    for (const [type, ref] of [
      ['oracle', { name: 'X" COMPILE; DROP TABLE Y', type: 'VIEW' }],
      ['oracle', { name: 'NAO_EXISTE', type: 'VIEW' }],
      ['oracle', { name: 'PCPEDC', type: 'TABLE' }],
      ['postgres', { name: 'fn', type: 'FUNCTION' }]
    ] as const) {
      expect((await recompileObject(ctx, cfg(type), ref, vi.fn())).success).toBe(false);
    }
    expect(executeQuery.mock.calls.some((c) => /ALTER/.test(c[1]))).toBe(false);
  });

  it('conexão somente leitura avisa que nem adianta tentar os outros', async () => {
    const { ctx } = makeCtx({ 'SELECT STATUS': ok([{ STATUS: 'INVALID' }]), ALTER: failed('somente leitura', { blocked: true }) });
    expect(await recompileObject(ctx, cfg('oracle'), { name: 'VW_B', type: 'VIEW' }, vi.fn())).toMatchObject({ success: false, blocked: true, error: 'somente leitura' });
  });
});
