import { describe, expect, it, vi } from 'vitest';
import type { DbImportBatch, DbImportBatchResult } from '../../../../shared/databaseImportTypes';
import type { ImportPlan } from './importPlan';
import { importScript, runImport, splitBatches } from './importRun';

const planOf = (n: number): ImportPlan => ({
  columns: [{ name: 'COD', type: 'NUMBER' }, { name: 'DT', type: 'DATE', expression: 'SYSDATE' }],
  rows: Array.from({ length: n }, (_, i) => ({ line: i + 2, values: [String(i + 1)] })),
  problems: [],
  problemCount: 0,
  rounded: []
});
const ok = (batch: DbImportBatch): DbImportBatchResult => ({ success: true, inserted: batch.rows.length, rowErrors: [] });

function sessionWith(insert: (batch: DbImportBatch) => DbImportBatchResult) {
  return { insertRows: vi.fn(async (b: DbImportBatch) => insert(b)), commit: vi.fn(async () => undefined), rollback: vi.fn(async () => undefined) };
}
const run = (session: ReturnType<typeof sessionWith>, n: number, isStopped = () => false) => runImport(session, 'T', planOf(n), vi.fn(), { isStopped, gaveUp: new Promise(() => undefined) });

describe('splitBatches', () => {
  it('por quantidade e por tamanho em bytes', () => {
    const rows = planOf(5).rows;
    expect(splitBatches(rows, 2).map((b) => b.length)).toEqual([2, 2, 1]);
    const wide = ['é'.repeat(50), 'x', 'y'].map((v, i) => ({ line: i, values: [v] }));
    expect(splitBatches(wide, 100, 60).map((b) => b.length)).toEqual([1, 2]);
    expect(splitBatches([])).toEqual([]);
  });
});

describe('runImport', () => {
  it('confirma só depois de tudo entrar', async () => {
    const session = sessionWith(ok);
    expect(await run(session, 1200)).toEqual({ status: 'done', inserted: 1200 });
    expect(session.insertRows).toHaveBeenCalledTimes(3);
    expect(session.commit).toHaveBeenCalledTimes(1);
    expect(session.rollback).not.toHaveBeenCalled();
  });

  it('linha recusada: segue procurando nos outros lotes e desfaz', async () => {
    const session = sessionWith((b) => ({ success: false, inserted: b.rows.length - 1, rowErrors: [{ index: 3, message: 'ORA-00001' }] }));
    const outcome = await run(session, 1000);
    expect(outcome).toEqual({ status: 'failed', more: false, error: undefined, lines: [{ line: 5, message: 'ORA-00001' }, { line: 505, message: 'ORA-00001' }] });
    expect(session.commit).not.toHaveBeenCalled();
    expect(session.rollback).toHaveBeenCalledTimes(1);
  });

  it('para de procurar em 50 erros', async () => {
    const session = sessionWith((b) => ({ success: false, inserted: 0, rowErrors: b.rows.map((_, index) => ({ index, message: 'x' })) }));
    const outcome = await run(session, 1000);
    expect(outcome).toMatchObject({ status: 'failed', more: true });
    expect(outcome.status === 'failed' && outcome.lines).toHaveLength(50);
    expect(session.insertRows).toHaveBeenCalledTimes(1);
  });

  it('falha geral, exceção e conta que não fecha desfazem', async () => {
    const broken = sessionWith(() => ({ success: false, inserted: 0, rowErrors: [], error: 'ORA-00942' }));
    expect(await run(broken, 1000)).toMatchObject({ status: 'failed', error: 'ORA-00942', lines: [] });
    expect(broken.insertRows).toHaveBeenCalledTimes(1);
    const thrown = sessionWith(() => {
      throw new Error('rede');
    });
    expect(await run(thrown, 1)).toMatchObject({ status: 'failed', error: 'rede' });
    const short = sessionWith(() => ({ success: true, inserted: 1, rowErrors: [] }));
    expect(await run(short, 2)).toMatchObject({ status: 'failed', error: expect.stringContaining('1 de 2') });
    for (const s of [broken, thrown, short]) expect(s.commit).not.toHaveBeenCalled();
  });

  it('parar desfaz, mesmo com o último lote já aceito', async () => {
    let stopped = false;
    const session = sessionWith((b) => {
      stopped = true;
      return ok(b);
    });
    expect(await run(session, 10, () => stopped)).toEqual({ status: 'stopped', waiting: false });
    expect(session.commit).not.toHaveBeenCalled();
    expect(session.rollback).toHaveBeenCalled();
  });

  it('parar com o lote preso numa trava não espera o banco', async () => {
    const session = sessionWith(ok);
    session.insertRows.mockReturnValue(new Promise(() => undefined));
    const outcome = await runImport(session, 'T', planOf(1), vi.fn(), { isStopped: () => true, gaveUp: Promise.resolve() });
    expect(outcome).toEqual({ status: 'stopped', waiting: false });
    let stopped = false;
    const gaveUp = new Promise<void>((resolve) => setTimeout(() => ((stopped = true), resolve()), 5));
    expect(await runImport(session, 'T', planOf(1), vi.fn(), { isStopped: () => stopped, gaveUp })).toEqual({ status: 'stopped', waiting: true });
    expect(session.commit).not.toHaveBeenCalled();
  });

  it('confirmação que falha não vira "nada gravado"', async () => {
    const session = sessionWith(ok);
    session.commit.mockRejectedValue(new Error('ORA-03113'));
    expect(await run(session, 1)).toEqual({ status: 'unknown', error: 'ORA-03113' });
  });
});

describe('importScript', () => {
  it('um INSERT por linha, com o valor fixo', () => {
    expect(importScript('T', planOf(2), { dialect: 'oracle', convertIsoDates: true })).toBe('INSERT INTO T (COD, DT) VALUES (1, SYSDATE);\nINSERT INTO T (COD, DT) VALUES (2, SYSDATE);');
  });
});
