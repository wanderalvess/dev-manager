import { describe, expect, it } from 'vitest';
import type { TestCompleteLibraryEntry, TestCompletePlanScenario } from '../../../shared/testCompleteProjectTypes';
import { EMPTY_LIBRARY_FILTERS, filterOptions, filterRows, refOfKey, rowKey, sortRows } from './testCompleteLibraryView';
import type { LibraryFilters } from './testCompleteLibraryView';
import { scenarioRows } from './testCompleteStepView';

const scenario = (name: string, folders: string[], enabled = true): TestCompletePlanScenario => ({
  id: name,
  name,
  folders,
  enabled,
  unit: 'Vendas',
  procedure: name.replace(/\s/g, ''),
  problem: null
});

const rows = scenarioRows([
  {
    id: 'a',
    routine: 'Rotina A',
    folder: 'C:\\projetos\\vendas',
    problem: null,
    connections: [],
    problems: [],
    scenarios: [scenario('Cenário 10', ['Venda', 'Desconto']), scenario('Cenário 2', ['Venda'], false)]
  },
  { id: 'b', routine: 'Rotina B', folder: 'C:\\projetos\\caixa', problem: null, connections: [], problems: [], scenarios: [scenario('Cenário 3', ['Vendas antigas'])] }
]);

const entry = (extra: Partial<TestCompleteLibraryEntry>): TestCompleteLibraryEntry => ({
  steps: 1, screenSteps: 1, checkedTables: [], tables: [], changesData: false, connections: [], workbooks: [], gaps: 0, errors: [], ...extra
});
const library = new Map([
  [rows[0].key, entry({ steps: 9, tables: ['NOTA_SAIDA'], workbooks: ['Vendas10.xls'], changesData: true })],
  [rows[1].key, entry({ steps: 4 })]
]);

const names = (filters: Partial<LibraryFilters>) => filterRows(rows, library, { ...EMPTY_LIBRARY_FILTERS, ...filters }).map((r) => r.scenario.name);

describe('biblioteca de cenários', () => {
  it.each<[string, Partial<LibraryFilters>, string[]]>([
    ['tabela', { query: 'nota_saida' }, ['Cenário 10']],
    ['planilha', { query: 'vendas10' }, ['Cenário 10']],
    ['rotina', { routine: 'Rotina B' }, ['Cenário 3']],
    ['projeto', { projectId: 'a' }, ['Cenário 10', 'Cenário 2']],
    ['pasta do plano, sem pegar outra de nome parecido', { folder: 'Venda' }, ['Cenário 10', 'Cenário 2']],
    ['habilitados', { enabledOnly: true }, ['Cenário 10', 'Cenário 3']],
    ['altera o banco', { changesData: true }, ['Cenário 10']]
  ])('filtra por %s', (_, filters, expected) => {
    expect(names(filters)).toEqual(expected);
  });

  it('ordena pelo número do nome e pela quantidade de passos, com quem não foi lido antes', () => {
    const sorted = (column: 'name' | 'steps') => sortRows(rows, library, { column, descending: false }).map((r) => r.scenario.name);
    expect(sorted('name')).toEqual(['Cenário 2', 'Cenário 3', 'Cenário 10']);
    expect(sorted('steps')).toEqual(['Cenário 3', 'Cenário 2', 'Cenário 10']);
  });

  it('lista as opções com as pastas de todos os níveis', () => {
    const options = filterOptions(rows);
    expect(options.folders).toEqual(['Venda', 'Venda › Desconto', 'Vendas antigas']);
    expect(options.projects.map((p) => p.label)).toEqual(['Rotina A · vendas', 'Rotina B · caixa']);
  });

  it('volta da chave da linha para o cenário', () => {
    expect(refOfKey(rowKey({ projectId: 'a', scenarioId: 'Venda › Cenário 10' }))).toEqual({ projectId: 'a', scenarioId: 'Venda › Cenário 10' });
  });
});
