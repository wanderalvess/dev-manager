import { describe, expect, it } from 'vitest';
import { matchScenarios, savedRoutine, suggestRoutine } from './testCompleteFailureMatch';
import { scenarioRows } from './testCompleteStepView';

const scenario = (name: string, folders: string[], procedure = name) => ({
  id: `${folders.join('/')}/${name}`, name, folders, enabled: true, unit: 'CenariosVenda', procedure, problem: null
});
const listing = (id: string, routine: string, scenarios: ReturnType<typeof scenario>[]) => ({
  id, routine, folder: `C:\\testes\\${id}`, problem: null, connections: [], problems: [], scenarios
});
const rows = scenarioRows([
  listing('a', 'Rotina A', [scenario('Cenário 01', ['Vendas']), scenario('Cenário 01', ['Devoluções']), scenario('Cenário 02', ['Vendas'], 'ConsultaPreco')]),
  listing('b', 'Rotina B', [scenario('Cenário 09', ['Caixa'])])
]);
const ids = (found: ReturnType<typeof matchScenarios>) => found.map((row) => row.scenario.id);

describe('matchScenarios', () => {
  it('acha pelo nome sem diferenciar acento e espaço, e desempata pelas pastas do log', () => {
    expect(ids(matchScenarios(rows, 'cenario01', ['Projeto', 'Devoluções']))).toEqual(['Devoluções/Cenário 01']);
    expect(matchScenarios(rows, 'Cenário 01', [])).toHaveLength(2);
  });

  it('acha pelo procedimento ou pelo começo do nome do log', () => {
    expect(ids(matchScenarios(rows, 'ConsultaPreco', []))).toEqual(['Vendas/Cenário 02']);
    expect(ids(matchScenarios(rows, 'Cenário 09 - Sangria', []))).toEqual(['Caixa/Cenário 09']);
    expect(matchScenarios(rows, 'Cenário 010', [])).toEqual([]);
    expect(matchScenarios(rows, '', [])).toEqual([]);
  });
});

describe('rotina da suíte', () => {
  it('propõe a única que tem o cenário, depois a citada no nome da suíte', () => {
    expect(suggestRoutine(rows, 'SUITE_X', 'Cenário 09', [])).toBe('Rotina B');
    expect(suggestRoutine(rows, 'Regressivo Rotina B', 'Não existe', [])).toBe('Rotina B');
    expect(suggestRoutine(rows, 'SUITE_X', 'Não existe', [])).toBe('Rotina A');
  });

  it('só usa a resposta salva se a rotina ainda existe', () => {
    expect(savedRoutine({ 'Suíte Vendas': 'Rotina B' }, 'SUITE VENDAS', rows)).toBe('Rotina B');
    expect(savedRoutine({ 'Suíte Vendas': 'Rotina C' }, 'Suíte Vendas', rows)).toBeNull();
    expect(savedRoutine({}, 'Suíte Vendas', rows)).toBeNull();
  });
});
