import { describe, expect, it } from 'vitest';
import { CASE_STEPS_MAX, apiHintFromZephyrStep, parseCaseSteps, zephyrDcStepsToCaseSteps } from './evidenceCaseSteps';

describe('parseCaseSteps', () => {
  it('lê uma linha por passo e tira a numeração', () => {
    expect(parseCaseSteps('1. Abrir a tela\n2) Informar o pedido\nPasso 3: Salvar\n\n- Conferir')).toEqual([
      { title: 'Abrir a tela' },
      { title: 'Informar o pedido' },
      { title: 'Salvar' },
      { title: 'Conferir' }
    ]);
  });

  it('colunas por TAB viram passo, dados de teste e resultado esperado, sem a linha de cabeçalho', () => {
    const text = 'Step\tTest Data\tExpected Result\r\n1. Logar\tuser=ana\tEntra no sistema\nSalvar\t\tMensagem de sucesso';
    expect(parseCaseSteps(text)).toEqual([
      { title: 'Logar', testData: 'user=ana', expected: 'Entra no sistema' },
      { title: 'Salvar', expected: 'Mensagem de sucesso' }
    ]);
  });

  it('com " | " e duas colunas, a segunda é o resultado esperado', () => {
    expect(parseCaseSteps('Clicar em Salvar | Grava o pedido')).toEqual([{ title: 'Clicar em Salvar', expected: 'Grava o pedido' }]);
  });

  it('limita a quantidade e ignora texto vazio', () => {
    expect(parseCaseSteps('  \n\n')).toEqual([]);
    expect(parseCaseSteps(Array.from({ length: CASE_STEPS_MAX + 20 }, (_, i) => `Passo x${i}`).join('\n'))).toHaveLength(CASE_STEPS_MAX);
  });
});

describe('zephyrDcStepsToCaseSteps', () => {
  it('ordena pelo index mesmo quando a lista chega invertida', () => {
    const steps = zephyrDcStepsToCaseSteps([
      { index: 1, description: 'Rotina 363<ol><li>Acessar a rotina 363</li></ol>', testData: '<br /><br />', expectedResult: '<ol><li>Tela inicial.</li><li>Gravado com sucesso.</li></ol>' },
      { index: 0, description: 'Rotina 584<ol><li>Cadastrar a ordem</li></ol>', testData: '<strong>SQL Apoio:</strong><br />insertRotina584', expectedResult: 'Ordem cadastrada.<br /><img src="../rest/tests/1.0/attachment/image/652101" />' }
    ]);
    expect(steps.map((s) => s.title)).toEqual(['Rotina 584', 'Rotina 363']);
    expect(steps[0].testData).toBe('Ação: Cadastrar a ordem\nSQL Apoio:\ninsertRotina584');
  });

  it('converte HTML em texto e descarta imagens e campos vazios', () => {
    const [step] = zephyrDcStepsToCaseSteps([
      { index: 0, description: 'Passo A', testData: '<strong>SQL Apoio:</strong><br />insertRotina584', expectedResult: '<ol><li>Primeiro&nbsp;item</li><li>Segundo &amp; último</li></ol><img src="x" />' }
    ]);
    expect(step.testData).toBe('SQL Apoio:\ninsertRotina584');
    expect(step.expected).toBe('Primeiro item; Segundo & último');
  });

  it('não descarta passos sem descrição e mantém os sem index no fim', () => {
    const steps = zephyrDcStepsToCaseSteps([
      { description: '<br />' },
      { description: 'Sem índice' },
      { index: 0, description: 'Com índice' }
    ]);
    expect(steps.map((s) => s.title)).toEqual(['Com índice', 'Passo 2', 'Sem índice']);
    expect(steps.map((s) => s.zephyrIndex)).toEqual([0, 1, 2]);
    expect(steps[0].testData).toBeUndefined();
    expect(steps[0].expected).toBeUndefined();
  });

  it('guarda o índice do Zephyr e nomeia o passo que chama outro caso', () => {
    const steps = zephyrDcStepsToCaseSteps([
      { index: 0, description: 'Abrir' },
      { index: 1, testCaseKey: 'DDWMISSI-T10' },
      { index: 2, description: 'Gravar', expectedResult: 'OK' }
    ]);
    expect(steps.map((s) => [s.title, s.zephyrIndex])).toEqual([['Abrir', 0], ['Executar o caso DDWMISSI-T10', 1], ['Gravar', 2]]);
  });
});

describe('zephyrDcStepsToCaseSteps (pontuação)', () => {
  it('não duplica pontuação ao juntar resultados esperados', () => {
    const [step] = zephyrDcStepsToCaseSteps([{ index: 0, description: 'Passo', expectedResult: '<ol><li>Ordem cadastrada.</li><li>Será gravada</li></ol>' }]);
    expect(step.expected).toBe('Ordem cadastrada. Será gravada');
  });
});

describe('apiHintFromZephyrStep', () => {
  it('extrai rota, método e regras do passo de API do caso DDWMISSI-T35', () => {
    const hint = apiHintFromZephyrStep({
      description: '<ol><li>Performar GET na URI /api/wholesale/v1/price/discount-policy </li><li>Informar os parâmetros (Dados Teste)</li></ol>',
      testData: "Filial =5,1,2<br />/api/wholesale/v1/price/discount-policy?pageSize=1000&amp;page=1&amp;branchId=5,1,2&amp;callOrigin=WSH&amp;resale=true&amp;typeOfMerchandise=CB,KT,L,PA ",
      expectedResult: 'Apresentar os dados do JSON.<br />Retornar o atributo <strong>discountPolicy </strong>com<ul><li>id da politica</li></ul>StatusCode 200 OK'
    });
    expect(hint).toEqual({
      method: 'GET',
      path: '/api/wholesale/v1/price/discount-policy?pageSize=1000&page=1&branchId=5,1,2&callOrigin=WSH&resale=true&typeOfMerchandise=CB,KT,L,PA',
      checks: ['status 200', 'contem discountPolicy']
    });
  });

  it('não sugere nada quando o passo não tem rota de API', () => {
    expect(apiHintFromZephyrStep({ description: 'Acessar a rotina 363', expectedResult: 'Tela inicial' })).toBeUndefined();
  });
});

describe('apiHintFromZephyrStep (rotas /winthor)', () => {
  it('reconhece rota /winthor/... do caso T1612', () => {
    const hint = apiHintFromZephyrStep({
      description: '<ol><li>Enviar uma solicitação GET para o endpoint /payments/pdv-sync</li></ol>',
      testData: '<div>url: /winthor/cliente/v1/payments/pdvsync</div>',
      expectedResult: 'Deverá retornar Status Code 200 e o campo data'
    });
    expect(hint?.path).toBe('/winthor/cliente/v1/payments/pdvsync');
    expect(hint?.method).toBe('GET');
    expect(hint?.checks).toEqual(['status 200', 'contem data']);
  });
});
