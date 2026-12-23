import { describe, expect, it } from 'vitest';
import { describeConcentration, failureReason, formatPercent, formatStart } from './testCompleteText';
import type { TestCompleteError, TestCompleteScenario } from './testCompleteTypes';

const diverge = (field: string, expected = '10', actual = '0'): TestCompleteError => ({ kind: 'divergence', field, expected, actual, message: '' });
const failed = (area: string, name: string, ...errors: TestCompleteError[]): TestCompleteScenario => ({ name, areas: area.split('/'), status: 'failed', errors });

describe('failureReason', () => {
  it('diz de qual campo é cada valor quando há mais de um, sem repetir linha igual', () => {
    expect(failureReason(failed('A', '1', diverge('VL', '5', '6'), diverge('COD', '1', '2'), diverge('VL', '5', '6'))).details).toEqual(['VL: 5 → 6', 'COD: 1 → 2']);
  });
  it('mostra o valor vazio, a mensagem original e avisa quando o log não traz nenhuma', () => {
    expect(failureReason(failed('A', '1', { kind: 'other', message: 'Objeto 12 não encontrado' })).details).toEqual(['Objeto 12 não encontrado']);
    expect(failureReason(failed('A', '1', diverge('VL', '5', ''))).details).toEqual(['5 → (vazio)']);
    expect(failureReason(failed('A', '1')).details).toEqual(['O log não traz a mensagem de erro.']);
  });
});

describe('formatação', () => {
  it('não arredonda para 100% nem para 0% quando sobra alguma falha', () => {
    expect([formatPercent(999, 1000), formatPercent(1, 1000), formatPercent(3, 4), formatPercent(5, 5), formatPercent(0, 0)]).toEqual(['99%', '1%', '75%', '100%', '-']);
  });
  it('escreve a data do log e aceita log sem data', () => {
    expect(formatStart(new Date(2026, 11, 18, 22, 10).getTime())).toBe('18/12/2026 22:10');
    expect(formatStart(null)).toBe('sem data');
  });
});

describe('describeConcentration', () => {
  it('fala só do que existe e concorda no singular', () => {
    expect(describeConcentration({ failures: 0, topAreas: null, topCombination: null, stoppedBeforeValidation: 0 })).toEqual([]);
    const items = describeConcentration({
      failures: 2,
      topAreas: { names: ['Venda'], failures: 2, totalAreas: 1 },
      topCombination: { fields: ['VL', 'COD'], scenarios: 1 },
      stoppedBeforeValidation: 1
    });
    expect(items.map((item) => `${item.value} ${item.title}`)).toEqual([
      '2 de 2 falhas na única área',
      '1 cenário falha só por VL, COD',
      '1 de 2 parou antes da validação'
    ]);
  });
});
