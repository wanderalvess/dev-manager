import { describe, expect, it } from 'vitest';
import type { QueryResult } from '../../../shared/types';
import { canRunAgain, releaseOldRows, stepOutcome, stepTitle, stepToShow, summarizeScript, type ScriptStep } from './scriptSteps';

const res = (over: Partial<QueryResult>): QueryResult => ({ success: true, columns: [], rows: [], rowCount: 0, executionTimeMs: 5, isQuery: false, ...over });
const query = (n: number) => res({ isQuery: true, columns: ['A'], rows: Array.from({ length: n }, (_, i) => ({ A: i })), rowCount: n });
const step = (over: Partial<ScriptStep>): ScriptStep => ({ sql: 'SELECT 1 FROM DUAL', binds: {}, shownSql: '', status: 'ok', result: null, ...over });

describe('canRunAgain', () => {
  it('só repete o que não grava', () => {
    for (const sql of ['SELECT 1', '-- total\nselect * from t for update', 'WITH a AS (SELECT 1) SELECT * FROM a', 'SHOW TABLES']) expect(canRunAgain(sql)).toBe(true);
    for (const sql of [
      'UPDATE t SET a = a + 1 RETURNING *',
      'INSERT INTO t SELECT 1 RETURNING *',
      'WITH x AS (DELETE FROM t RETURNING *) SELECT * FROM x',
      'EXPLAIN ANALYZE DELETE FROM t',
      'CALL p()',
      'BEGIN p; END;'
    ])
      expect(canRunAgain(sql)).toBe(false);
  });
});

describe('releaseOldRows', () => {
  it('solta as consultas mais antigas e nunca a última', () => {
    const steps = [step({ result: query(4) }), step({ result: query(4) }), step({ result: query(4) })];
    const next = releaseOldRows(steps, 8);
    expect(next.map((s) => s.result!.rows.length)).toEqual([0, 4, 4]);
    expect(next[0]).toMatchObject({ isReleased: true, result: { rowCount: 4 } });
    expect(releaseOldRows([step({ result: query(20) })], 8)[0].result!.rows).toHaveLength(20);
  });

  it('não solta o que não pode rodar de novo sem efeito, nem mexe abaixo do limite', () => {
    const returning = step({ sql: 'INSERT INTO t VALUES (1) RETURNING *', result: query(9) });
    expect(releaseOldRows([returning, step({ result: query(4) })], 8)[0].isReleased).toBeUndefined();
    const small = [step({ result: query(1) })];
    expect(releaseOldRows(small, 8)).toBe(small);
  });
});

describe('o que mostrar e contar', () => {
  it('mostra o erro; sem erro, a última consulta; sem consulta, o último comando', () => {
    const ok = step({ sql: 'COMMIT', result: res({}) });
    expect(stepToShow([step({ result: query(1) }), step({ status: 'error', result: res({ success: false }) }), step({ status: 'skipped' })])).toBe(1);
    expect(stepToShow([ok, step({ result: query(0) }), ok])).toBe(1);
    expect(stepToShow([ok, ok])).toBe(1);
    expect(stepToShow([ok, ok, step({ status: 'skipped' })])).toBe(1);
  });

  it('ao continuar, não volta para o erro que a pessoa já viu', () => {
    const steps = [step({ status: 'error', result: res({ success: false }) }), step({ result: query(1) }), step({ sql: 'COMMIT', result: res({}) })];
    expect(stepToShow(steps, 1)).toBe(1);
  });

  it('conta concluídos, erros, não executados e o tempo', () => {
    const steps = [step({ result: res({}) }), step({ status: 'error', result: res({ success: false }) }), step({ status: 'skipped' })];
    expect(summarizeScript(steps)).toEqual({ total: 3, done: 1, failed: 1, skipped: 1, running: null, timeMs: 10 });
    expect(summarizeScript([step({}), step({ status: 'running' })]).running).toBe(2);
    expect(summarizeScript([step({}), step({ status: 'waiting' }), step({ status: 'waiting' })]).running).toBe(2);
  });

  it('descreve o resultado em poucas palavras', () => {
    expect(stepOutcome(step({ result: query(1) }))).toBe('1 linha');
    expect(stepOutcome(step({ result: { ...query(100), truncated: true } }))).toBe('100 linhas (há mais)');
    expect(stepOutcome(step({ result: res({ affectedRows: 2 }) }))).toBe('2 linhas afetadas');
    expect(stepOutcome(step({ result: res({}) }))).toBe('concluído');
    expect(stepOutcome(step({ status: 'error', result: res({ success: false, error: 'ORA-00942: x\nmais' }) }))).toBe('ORA-00942: x');
  });

  it('o título pula o comentário de cima', () => {
    expect(stepTitle('-- pedidos\nSELECT *\nFROM PCPEDC')).toBe('SELECT *');
  });
});
