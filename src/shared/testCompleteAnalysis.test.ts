import { describe, expect, it } from 'vitest';
import { analyzeFailureCauses, countByStatus, findConcentration, groupByArea, UNKNOWN_FIELD_LABEL } from './testCompleteAnalysis';
import type { TestCompleteError, TestCompleteRun, TestCompleteScenario } from './testCompleteTypes';

const diverge = (field: string, expected = '1', actual = '2'): TestCompleteError => ({ kind: 'divergence', field, expected, actual, message: '' });
const other = (message: string): TestCompleteError => ({ kind: 'other', message });
const failed = (areas: string, name: string, ...errors: TestCompleteError[]): TestCompleteScenario => ({ name, areas: areas.split('/'), status: 'failed', errors });
const passed = (areas: string, name: string): TestCompleteScenario => ({ name, areas: areas.split('/').filter(Boolean), status: 'passed', errors: [] });
const makeRun = (scenarios: TestCompleteScenario[]): TestCompleteRun => ({
  fileName: 'a.mht', suite: 'S', machine: '', user: '', testCompleteVersion: '', startedAt: 1, durationMinutes: 1, errorMessages: 0, scenarios, scenariosWithoutDetail: 0
});

describe('groupByArea', () => {
  const scenarios = [passed('A/B/C/D', '1'), failed('A/B/C/E', '2'), failed('X', '3'), failed('X', '4'), passed('', '5')];
  it('agrupa pelos primeiros níveis, com mais falhas primeiro', () => {
    expect(groupByArea(scenarios).map((a) => [a.name, a.counts.failed, a.counts.total])).toEqual([['X', 2, 2], ['A › B › C', 1, 2], ['(raiz)', 0, 1]]);
    expect(groupByArea(scenarios, 4).map((a) => a.name)).toEqual(['X', 'A › B › C › E', '(raiz)', 'A › B › C › D']);
  });
  it('conta cada status, inclusive o desconhecido', () => {
    expect(countByStatus([...scenarios, { ...passed('A', '6'), status: 'other' }])).toEqual({ passed: 2, warning: 0, failed: 3, other: 1, total: 6 });
  });
});

describe('analyzeFailureCauses', () => {
  it('separa quem chegou à validação e ordena os campos por cenários atingidos', () => {
    const causes = analyzeFailureCauses(makeRun([
      failed('A', '1', diverge('VL', '10', '0'), diverge('VL', '10', '0'), diverge('COD')),
      failed('A', '2', diverge('VL', '5', '4')),
      failed('A', '3', other('Janela 12 não abriu')),
      failed('A', '4'),
      { ...failed('A', '5', diverge('IGNORADO')), status: 'warning' }
    ]));
    expect(causes).toMatchObject({ failures: 4, reachedValidation: 2 });
    expect(causes.fields.map((f) => [f.field, f.scenarios, f.occurrences])).toEqual([['VL', 2, 3], ['COD', 1, 1]]);
    expect(causes.fields[0].examples[0]).toEqual({ expected: '10', actual: '0', count: 2 });
    expect(causes.combinations.map((c) => [c.fields, c.scenarios, c.accumulated])).toEqual([[[], 2, 0.5], [['COD', 'VL'], 1, 0.75], [['VL'], 1, 1]]);
  });

  it('conta separado o mesmo nome em áreas diferentes', () => {
    expect(analyzeFailureCauses(makeRun([failed('A', 'C1', diverge('VL')), failed('B', 'C1', diverge('VL'))])).fields[0].scenarios).toBe(2);
  });

  it('junta o mesmo erro com números diferentes, uma vez por cenário, e mostra a mensagem inteira', () => {
    const tail = ` ${'z'.repeat(200)}`;
    const causes = analyzeFailureCauses(makeRun([
      failed('A', '1', other(`Objeto 1 sumiu${tail}`), other(`Objeto 22 sumiu${tail}`)),
      failed('A', '2', other(`Objeto 333 sumiu${tail}`))
    ]));
    expect(causes.otherErrors).toEqual([{ message: `Objeto # sumiu${tail}`, scenarios: 2 }]);
  });

  it('dá nome ao campo que o log não informa e aceita execução sem falhas', () => {
    expect(analyzeFailureCauses(makeRun([failed('A', '1', diverge(''))])).fields[0].field).toBe(UNKNOWN_FIELD_LABEL);
    expect(analyzeFailureCauses(makeRun([passed('A', '1')]))).toEqual({ failures: 0, reachedValidation: 0, fields: [], otherErrors: [], combinations: [] });
  });
});

describe('findConcentration', () => {
  it('aponta as áreas que somam metade das falhas e a combinação mais comum', () => {
    const run = makeRun([
      failed('A', '1', diverge('ICMS')), failed('A', '2', diverge('ICMS')), failed('A', '3', other('x')),
      failed('B', '4', other('x')), failed('B', '5', other('x')), failed('C', '6', other('x')), passed('D', '7')
    ]);
    expect(findConcentration(run)).toEqual({
      failures: 6,
      topAreas: { names: ['A'], failures: 3, totalAreas: 4 },
      topCombination: { fields: ['ICMS'], scenarios: 2 },
      stoppedBeforeValidation: 4
    });
  });
  it('não aponta nada quando não há falha', () => {
    expect(findConcentration(makeRun([passed('A', '1')]))).toEqual({ failures: 0, topAreas: null, topCombination: null, stoppedBeforeValidation: 0 });
  });
});
