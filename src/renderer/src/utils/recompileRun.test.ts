import { describe, expect, it, vi } from 'vitest';
import type { DbObjectRef, DbRecompileResult } from '../../../shared/databaseCodeTypes';
import { mainCompileError, recompileOrder, runRecompile } from './recompileRun';

const ref = (name: string, type: DbObjectRef['type'] = 'PACKAGE BODY'): DbObjectRef => ({ name, type });
const done = (valid: boolean, extra: Partial<DbRecompileResult> = {}): DbRecompileResult => ({ success: true, valid, errors: [], ...extra });
const quiet = { onProgress: vi.fn(), isCancelled: () => false };

describe('recompilar', () => {
  it('começa pelo que os outros usam', () => {
    expect(recompileOrder([ref('T', 'TRIGGER'), ref('B'), ref('S', 'PACKAGE'), ref('V', 'VIEW'), ref('A')]).map((o) => o.name)).toEqual(['S', 'V', 'A', 'B', 'T']);
  });

  it('repete com os que sobraram: A só compila depois de B', async () => {
    const valid = new Set<string>();
    const recompile = vi.fn(async ({ name }: DbObjectRef) => {
      if (name !== 'A' || valid.has('B')) valid.add(name);
      return done(valid.has(name));
    });
    expect(await runRecompile([ref('A'), ref('B')], recompile, quiet)).toEqual({ fixed: [ref('B'), ref('A')], stillInvalid: [] });
    expect(recompile.mock.calls.map(([o]) => o.name)).toEqual(['A', 'B', 'A']);
  });

  it('não insiste quando nenhum melhorou, e guarda o erro da conexão', async () => {
    const recompile = vi.fn(async () => done(false, { success: false, error: 'caiu' }));
    expect(await runRecompile([ref('A'), ref('B')], recompile, quiet)).toEqual({ fixed: [], stillInvalid: [{ ...ref('A'), error: 'caiu' }, { ...ref('B'), error: 'caiu' }] });
    expect(recompile).toHaveBeenCalledTimes(2);
  });

  it('parar: nenhum outro objeto é recompilado', async () => {
    let calls = 0;
    const result = await runRecompile([ref('A'), ref('B'), ref('C')], async () => (calls++, done(true)), { onProgress: vi.fn(), isCancelled: () => calls === 1 });
    expect(calls).toBe(1);
    expect(result).toMatchObject({ fixed: [ref('A')], stillInvalid: [ref('B'), ref('C')], stopped: 'cancelled' });
  });

  it('somente leitura para no primeiro', async () => {
    const recompile = vi.fn(async () => done(false, { success: false, blocked: true, error: 'somente leitura' }));
    expect(await runRecompile([ref('A'), ref('B')], recompile, quiet)).toMatchObject({ stopped: 'blocked', blockedReason: 'somente leitura' });
    expect(recompile).toHaveBeenCalledTimes(1);
  });
});

describe('erro principal da compilação', () => {
  it('pula os avisos de comando ignorado', () => {
    const e = (text: string) => ({ line: 1, position: 1, text });
    expect(mainCompileError([e('PL/SQL: Statement ignored'), e('ORA-00942: table or view does not exist')])?.text).toContain('ORA-00942');
    expect(mainCompileError([e('PL/SQL: Statement ignored')])?.text).toContain('ignored');
    expect(mainCompileError([])).toBeUndefined();
  });
});
