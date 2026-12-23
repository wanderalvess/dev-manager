import { describe, expect, it } from 'vitest';
import type { TestCompleteStep, TestCompleteStepAction } from '../../../shared/testCompleteStepTypes';
import { markUnknown } from '../../../shared/testCompleteUnknown';
import { conditionText, describeAction, keySegments, plainText, suggestFieldName } from './testCompleteStepText';
import { expectedView, formatSql, groupRepeated, neededValues, scenarioRows, searchScenarios } from './testCompleteStepView';

const options = { fieldNames: {}, values: new Map<string, string>() };
const keys = (target: string, value: string, extra: Partial<TestCompleteStepAction> = {}): TestCompleteStepAction =>
  ({ type: 'keys', target, value, dialog: null, conditions: [], procedure: 'P', ...extra }) as TestCompleteStepAction;
const step = (number: number, actions: TestCompleteStepAction[], extra: Partial<TestCompleteStep> = {}): TestCompleteStep => ({
  number, kind: 'screen', part: 'screen', unit: 'Venda', procedure: 'Incluir', file: 'Venda.sd', line: 1, args: [], actions, queries: [], expected: [], notices: [], ...extra
});
const say = (action: TestCompleteStepAction) => plainText(describeAction(action, options).pieces);

describe('suggestFieldName', () => {
  it.each([
    ['edtCodBarra', 'Código de barras'],
    ['fnQtde', 'Quantidade'],
    ['fnVlDesconto', 'Valor desconto'],
    ['btnIncluirItem', 'Incluir item'],
    ['DBEdit3', null],
    ['MudarParametro', 'Mudar parâmetro'],
    ['botão Não (2º botão)', null]
  ])('%s → %s', (target, name) => expect(suggestFieldName(target)).toBe(name));
});

describe('keySegments', () => {
  it('separa teclas do que é digitado', () => {
    expect(keySegments('1234[Enter]')).toEqual([{ key: false, text: '1234' }, { key: true, text: 'Enter' }]);
    expect(keySegments('a')).toEqual([{ key: true, text: 'A' }]);
    expect(keySegments('^[Home]')).toEqual([{ key: true, text: 'Ctrl+HOME' }]);
    expect(keySegments(markUnknown('caixa'))).toEqual([{ key: false, text: markUnknown('caixa') }]);
  });
});

describe('describeAction', () => {
  it('diz o que fazer, com o nome simples do campo', () => {
    expect(say(keys('edtCodBarra', '1234[Enter]'))).toBe('Digite 1234 e tecle Enter em Código de barras');
    expect(say(keys('frmVenda', 'A'))).toBe('Tecle A');
    expect(say(keys('', 'S', { dialog: 'Confirma?' } as Partial<TestCompleteStepAction>))).toBe('Na mensagem “Confirma?”, tecle S');
  });

  it('usa a correção salva e o valor informado', () => {
    const custom = { fieldNames: { edtx: 'Caixa' }, values: new Map([['caixa', '7']]) };
    expect(plainText(describeAction(keys('edtX', markUnknown('caixa')), custom).pieces)).toBe('Digite 7 em Caixa');
    expect(say(keys('edtX', markUnknown('caixa')))).toBe('Digite <caixa> em edtX');
  });

  it('distingue o que aparece às vezes do que depende de uma condição', () => {
    expect(conditionText(["Aliases.App.Window('#32770').Exists"])).toBe('se aparecer');
    expect(conditionText(['não (x.Exists)'])).toBe('só se não (x.Exists)');
    expect(conditionText(['total > 0'])).toBe('só se total > 0');
    expect(conditionText([])).toBeNull();
  });
});

describe('groupRepeated', () => {
  it('junta os itens iguais e tabela o que muda', () => {
    const item = (n: number, code: string) => step(n, [keys('edtCodBarra', code), keys('edtQt', '1')]);
    const [group, other] = groupRepeated([item(1, '10'), item(2, '20'), step(3, [keys('frm', 'S')])], options);
    expect(group).toMatchObject({ count: 2, last: 2, varying: [0], columns: ['Código de barras'], rows: [['10'], ['20']] });
    expect(other).toMatchObject({ count: 1, rows: [] });
  });

  it('não junta passos que fazem coisas diferentes', () => {
    expect(groupRepeated([step(1, [keys('a', '1')]), step(2, [keys('b', '1')])], options)).toHaveLength(2);
    expect(groupRepeated([step(1, [keys('a', '1')]), step(2, [keys('a', '1', { conditions: ['x'] })])], options)).toHaveLength(2);
  });
});

describe('valores, SQL e conferência', () => {
  it('pede cada valor uma vez', () => {
    const query = { connection: 's', sql: `WHERE A = ${markUnknown('Caixa')} AND B = ${markUnknown('nota')}`, changesData: false, previewSql: null, conditions: [], procedure: 'P' };
    expect(neededValues([step(1, [keys('a', markUnknown('caixa'))], { queries: [query] })])).toEqual(['caixa', 'nota']);
  });

  it('quebra o SQL só fora de aspas e parênteses', () => {
    expect(formatSql("SELECT A FROM T WHERE B = 'x and y' AND C IN (SELECT D FROM U)")).toBe(
      "SELECT A\nFROM T\nWHERE B = 'x and y'\n  AND C IN (SELECT D FROM U);"
    );
  });

  it('recolhe os campos zerados em todas as linhas', () => {
    const table = { file: 'v.xls', sheet: 'A', columns: ['ID', 'VL', 'DESC', 'OBS'], rows: [['1', '10', '0,00', ''], ['2', '20', '0', '']], problem: null };
    expect(expectedView(table, new Map())).toEqual({ columns: ['VL'], rows: [['10'], ['20']], zeros: [{ column: 'DESC', value: '0,00' }, { column: 'OBS', value: '' }] });
  });
});

describe('lista de cenários', () => {
  const scenario = { id: '1', name: 'Cenário 7', folders: ['Vendas', 'À vista'], enabled: true, unit: 'CenariosVenda', procedure: 'Cenario07', problem: null };
  const rows = scenarioRows([{ id: 'p', routine: 'Rotina A', folder: 'C:\\testes\\copia-2', problem: null, connections: [], scenarios: [scenario], problems: [] }]);

  it('busca por qualquer parte, sem acento', () => {
    expect(rows[0].project).toBe('copia-2');
    for (const query of ['cenario 7', 'a vista rotina', 'COPIA-2']) expect(searchScenarios(rows, query)).toHaveLength(1);
    expect(searchScenarios(rows, 'devolução')).toHaveLength(0);
  });
});
