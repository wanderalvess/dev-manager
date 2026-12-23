import { describe, expect, it } from 'vitest';
import { compareRuns, distinctSuites, sortRunsByStart } from './testCompleteCompare';
import type { TestCompleteRun, TestCompleteScenario, TestCompleteStatus } from './testCompleteTypes';

const scenario = (path: string, status: TestCompleteStatus = 'passed', field?: string): TestCompleteScenario => {
  const parts = path.split('/');
  return {
    name: parts[parts.length - 1],
    areas: parts.slice(0, -1),
    status,
    errors: field ? [{ kind: 'divergence', field, expected: '1', actual: '2', message: '' }] : []
  };
};
const makeRun = (scenarios: TestCompleteScenario[], over: Partial<TestCompleteRun> = {}): TestCompleteRun => ({
  fileName: 'a.mht', suite: 'S', machine: '', user: '', testCompleteVersion: '', startedAt: 1, durationMinutes: 1, errorMessages: 0, scenarios, scenariosWithoutDetail: 0, ...over
});
const compare = (before: TestCompleteScenario[], after: TestCompleteScenario[]) => compareRuns(makeRun(before), makeRun(after));

describe('compareRuns', () => {
  it('lista o que mudou, entrou e saiu', () => {
    const result = compare(
      [scenario('A/1'), scenario('A/2', 'failed'), scenario('A/3'), scenario('A/sai')],
      [scenario('A/1', 'failed'), scenario('A/2'), scenario('A/3'), scenario('A/entra')]
    );
    expect(result.sameResult).toBe(1);
    expect(result.changed.map((c) => [c.name, c.before, c.after])).toEqual([['1', 'passed', 'failed'], ['2', 'failed', 'passed']]);
    expect([result.added.map((s) => s.name), result.removed.map((s) => s.name)]).toEqual([['entra'], ['sai']]);
  });

  it('não mistura o mesmo nome em áreas diferentes', () => {
    const result = compare([scenario('Venda/C1'), scenario('Troca/C1', 'failed')], [scenario('Venda/C1', 'failed'), scenario('Troca/C1', 'failed')]);
    expect(result.changed).toEqual([{ name: 'C1', areas: ['Venda'], before: 'passed', after: 'failed' }]);
    expect(result.sameResult).toBe(1);
  });

  it('acompanha o cenário que mudou de área quando o nome é único', () => {
    const result = compare([scenario('Venda/C1', 'failed')], [scenario('Troca/C1')]);
    expect(result.changed).toEqual([{ name: 'C1', areas: ['Troca'], before: 'failed', after: 'passed' }]);
    expect([result.added, result.removed]).toEqual([[], []]);
  });

  it('não adivinha quando sobra mais de um cenário com o mesmo nome', () => {
    const result = compare([scenario('A/C1'), scenario('B/C1')], [scenario('X/C1', 'failed')]);
    expect(result.changed).toEqual([]);
    expect([result.added.length, result.removed.length]).toEqual([1, 2]);
  });

  it('separa o nome repetido dentro da mesma área', () => {
    const result = compare([scenario('A/C1'), scenario('A/C1', 'failed')], [scenario('A/C1', 'failed'), scenario('A/C1')]);
    expect(result.ambiguous).toEqual([{ name: 'C1', areas: ['A'], before: ['passed', 'failed'], after: ['failed', 'passed'] }]);
    expect([result.sameResult, result.changed.length]).toEqual([0, 0]);
  });

  it('mostra os campos que passaram a divergir e os que pararam', () => {
    const result = compare([scenario('A/1', 'failed', 'VL'), scenario('A/2', 'failed', 'COD')], [scenario('A/1', 'failed', 'VL'), scenario('A/2', 'failed', 'ICMS')]);
    expect([result.newFields, result.goneFields]).toEqual([['ICMS'], ['COD']]);
  });
});

describe('ordem e suítes', () => {
  it('ordena pela data do log, sem alterar a lista recebida', () => {
    const runs = [makeRun([], { startedAt: 30 }), makeRun([], { startedAt: null }), makeRun([], { startedAt: 10 })];
    expect(sortRunsByStart(runs).map((r) => r.startedAt)).toEqual([null, 10, 30]);
    expect(runs[0].startedAt).toBe(30);
  });
  it('lista as suítes diferentes uma vez', () => {
    expect(distinctSuites([makeRun([], { suite: 'B' }), makeRun([], { suite: 'A' }), makeRun([], { suite: 'B' })])).toEqual(['A', 'B']);
  });
});
