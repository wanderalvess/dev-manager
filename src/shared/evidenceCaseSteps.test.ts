import { describe, expect, it } from 'vitest';
import { CASE_STEPS_MAX, parseCaseSteps } from './evidenceCaseSteps';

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
