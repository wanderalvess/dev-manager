import { describe, expect, it } from 'vitest';
import type { TestCompleteError, TestCompleteRun, TestCompleteScenario } from '../../../shared/testCompleteTypes';
import { describeDelta, failureReason, filterFailures, formatPercent, formatStart, NO_FILTER, sortByLogStart } from './testCompleteView';

const diverge = (field: string, expected = '10', actual = '0'): TestCompleteError => ({ kind: 'divergence', field, expected, actual, message: '' });
const failed = (area: string, name: string, ...errors: TestCompleteError[]): TestCompleteScenario => ({ name, areas: area.split('/'), status: 'failed', errors });
const run: TestCompleteRun = {
  fileName: 'a.mht', suite: 'S', machine: '', user: '', testCompleteVersion: '', startedAt: 1, durationMinutes: 1, errorMessages: 0, scenariosWithoutDetail: 0,
  scenarios: [
    failed('Venda/NFC-e', 'Promoção', diverge('VL'), diverge('COD')),
    failed('Venda/NF-e', 'Tributação', diverge('VL')),
    failed('Troca', 'Sem cupom', { kind: 'other', message: 'Objeto 12 não encontrado' }),
    { ...failed('Troca', 'Aprovado'), status: 'passed' }
  ]
};
const names = (filter: object, levels = 2) => filterFailures(run, { ...NO_FILTER, ...filter }, levels).map((s) => s.name);

describe('filterFailures', () => {
  it('sem filtro, mostra só as falhas', () => {
    expect(names({})).toEqual(['Promoção', 'Tributação', 'Sem cupom']);
  });
  it('filtra por área, no nível mostrado na tela', () => {
    expect(names({ areas: ['Venda › NF-e'] })).toEqual(['Tributação']);
    expect(names({ areas: ['Venda'] }, 1)).toEqual(['Promoção', 'Tributação']);
  });
  it('distingue o campo entre outros, só aquele conjunto e quem parou antes da validação', () => {
    expect(names({ field: 'VL' })).toEqual(['Promoção', 'Tributação']);
    expect(names({ exactFields: ['VL'] })).toEqual(['Tributação']);
    expect(names({ exactFields: [] })).toEqual(['Sem cupom']);
  });
  it('acha o texto sem acento e sem diferenciar maiúsculas, e soma com o recorte', () => {
    expect(names({ text: 'promocao' })).toEqual(['Promoção']);
    expect(names({ text: 'NAO ENCONTRADO' })).toEqual(['Sem cupom']);
    expect(names({ text: 'venda', field: 'COD' })).toEqual(['Promoção']);
  });
});

describe('sortByLogStart', () => {
  it('segue a data do log e deixa no fim os que não têm data, na ordem de escolha', () => {
    const row = (fileName: string, startedAt?: number | null) => ({
      fileName,
      check: startedAt === undefined ? null : { filePath: '', fileName, sizeBytes: 0, problem: null, log: { suite: '', startedAt, machine: '', scenarios: 1 } }
    });
    const rows = [row('lendo'), row('novo', 20), row('sem data', null), row('antigo', 10)];
    expect(sortByLogStart(rows).map((r) => r.fileName)).toEqual(['antigo', 'novo', 'lendo', 'sem data']);
  });
});

describe('failureReason', () => {
  it('diz de qual campo é cada valor quando há mais de um, sem repetir linha igual', () => {
    expect(failureReason(failed('A', '1', diverge('VL', '5', '6'), diverge('COD', '1', '2'), diverge('VL', '5', '6'))).details).toEqual(['VL: 5 → 6', 'COD: 1 → 2']);
  });
  it('mostra o valor vazio, a mensagem original e avisa quando o log não traz nenhuma', () => {
    expect(failureReason(run.scenarios[2]).details).toEqual(['Objeto 12 não encontrado']);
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
  it('diz se a mudança é boa ou ruim conforme o número', () => {
    expect(describeDelta(80, 75, ' p.p.', true)).toEqual({ text: '+5 p.p. em relação à anterior', tone: 'good' });
    expect(describeDelta(12, 10, '', false)).toEqual({ text: '+2 em relação à anterior', tone: 'bad' });
    expect(describeDelta(10, 10, '', false).tone).toBe('neutral');
  });
});
