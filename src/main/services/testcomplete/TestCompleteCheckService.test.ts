import { describe, expect, it, vi } from 'vitest';
import { linkKey, type TestCompleteCheckRequest } from '../../../shared/testCompleteCheck';
import type { TestCompleteScenarioDetail } from '../../../shared/testCompleteProjectTypes';
import { EMPTY_TESTCOMPLETE_SETTINGS } from '../../../shared/testCompleteSettings';
import { markUnknown } from '../../../shared/testCompleteUnknown';
import type { DatabaseConnectionConfig, QueryResult } from '../../../shared/types';
import { TestCompleteCheckService } from './TestCompleteCheckService';

const query = (sql: string, changesData = false) => ({ connection: 'Servidor', sql, changesData, previewSql: null, conditions: [], procedure: 'Validar' });
const step = (number: number, kind: 'check' | 'database', queries: ReturnType<typeof query>[]) => ({
  number, kind, queries, expected: [{ file: 'a.xls', sheet: 'Venda', columns: ['TOTAL'], rows: [['10']], problem: null }]
});
const detail = {
  result: {
    steps: [
      step(1, 'database', [query('UPDATE NOTA SET TOTAL = 0', true)]),
      step(2, 'check', [query(`SELECT TOTAL FROM NOTA WHERE CAIXA = ${markUnknown('caixa')}`), query('DELETE FROM NOTA', true), query('DELETE FROM NOTA')])
    ]
  }
} as unknown as TestCompleteScenarioDetail;

const connection: DatabaseConnectionConfig = { id: 'db1', name: 'Homologação', type: 'oracle', host: 'h', port: 1521, database: 'd', user: 'u' };
const settings = { ...EMPTY_TESTCOMPLETE_SETTINGS, links: { [linkKey('p', 'servidor')]: 'db1' } };
const request: TestCompleteCheckRequest = { projectId: 'p', scenarioId: 's', step: 2, query: 0, values: { Caixa: '17' } };
const answer: QueryResult = { success: true, columns: ['TOTAL'], rows: [{ TOTAL: 10 }], rowCount: 1, executionTimeMs: 1, isQuery: true };

const service = (result: QueryResult = answer) => {
  const run = vi.fn(async () => result);
  return { run, checks: new TestCompleteCheckService({ read: async () => detail }, run) };
};

describe('TestCompleteCheckService', () => {
  it('roda o SELECT lido do projeto, na conexão ligada e com limite de linhas', async () => {
    const { run, checks } = service();
    const result = await checks.run(settings, [connection], request);
    expect(run).toHaveBeenCalledWith(connection, 'SELECT TOTAL FROM NOTA WHERE CAIXA = 17', 200);
    expect(result).toMatchObject({ passed: true, connection: 'Homologação', rowCount: 1 });
  });

  it.each([
    ['um comando que altera', { step: 1 }],
    ['um comando que altera dentro da conferência', { query: 1 }],
    ['um DELETE marcado por engano como leitura', { query: 2 }],
    ['um passo que não existe', { step: 9 }],
    ['sem o valor que falta', { values: {} }]
  ])('não chama o banco para %s', async (_, change) => {
    const { run, checks } = service();
    await expect(checks.run(settings, [connection], { ...request, ...change })).rejects.toThrow();
    expect(run).not.toHaveBeenCalled();
  });

  it('pede a ligação e recusa outro tipo de banco', async () => {
    const { run, checks } = service();
    await expect(checks.run(EMPTY_TESTCOMPLETE_SETTINGS, [connection], request)).rejects.toThrow('em Configurações');
    await expect(checks.run(settings, [{ ...connection, type: 'mysql' }], request)).rejects.toThrow('Oracle ou PostgreSQL');
    expect(run).not.toHaveBeenCalled();
  });

  it('um por vez, e o erro do banco chega a quem pediu', async () => {
    const failing = service({ ...answer, success: false, error: 'ORA-00942' });
    const first = failing.checks.run(settings, [connection], request);
    await expect(failing.checks.run(settings, [connection], request)).rejects.toThrow('Já há uma consulta');
    await expect(first).rejects.toThrow('ORA-00942');
    await expect(failing.checks.run(settings, [connection], request)).rejects.toThrow('ORA-00942');
  });
});
