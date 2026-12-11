import { describe, expect, it } from 'vitest';
import { buildBugDescription, buildBugSummary, jiraFieldValue } from './evidenceBug';
import type { EvidenceSession, EvidenceStep } from './evidenceTypes';

const step = (over: Partial<EvidenceStep>): EvidenceStep => ({ id: 's', title: 'Passo', result: 'passed', createdAt: '2026-01-01T00:00:00Z', ...over });

const session = (steps: EvidenceStep[], over: Partial<EvidenceSession> = {}): EvidenceSession => ({
  id: 'x',
  task: 'DDWMISSI-T4026',
  title: 'Caso',
  kind: 'qa',
  steps,
  videos: [],
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  ...over
});

describe('buildBugSummary', () => {
  it('usa o caso como prefixo e o resultado obtido como título', () => {
    const s = step({ id: 'a', title: 'Gravar pedido', result: 'failed', actual: 'Erro 500\nao gravar' });
    expect(buildBugSummary(session([s]), s)).toBe('[DDWMISSI-T4026] Erro 500 ao gravar');
  });

  it('sem obtido usa o título do passo; tarefa do Jira não vira prefixo', () => {
    const s = step({ id: 'a', title: 'Gravar pedido', result: 'failed' });
    expect(buildBugSummary(session([s], { task: 'DDWMISSI-6147' }), s)).toBe('Gravar pedido');
  });
});

describe('buildBugDescription', () => {
  it('lista os passos até o que falhou, com pré-condição, esperado, obtido e ambiente', () => {
    const a = step({ id: 'a', title: 'Abrir rotina 316', testData: 'Filial 1' });
    const b = step({ id: 'b', title: 'Gravar pedido', result: 'failed', expected: 'Pedido gravado', actual: 'Erro 500' });
    const c = step({ id: 'c', title: 'Imprimir' });
    const text = buildBugDescription(session([a, b, c], { precondition: 'Parâmetro 132 ativo', environment: 'WinThor 2.4 / homologação', cycleKey: 'DDWMISSI-C448' }), b);
    expect(text).toContain('*Origem:* DDWMISSI-T4026 · *Ciclo:* DDWMISSI-C448 · *Passo que falhou:* 2');
    expect(text).toContain('h3. Pré-condição\nParâmetro 132 ativo');
    expect(text).toContain('# Abrir rotina 316\n#* Dados: Filial 1\n# Gravar pedido');
    expect(text).not.toContain('Imprimir');
    expect(text).toContain('h3. Resultado esperado\nPedido gravado');
    expect(text).toContain('h3. Resultado obtido\nErro 500');
    expect(text).toContain('h3. Ambiente\nWinThor 2.4 / homologação');
  });

  it('inclui as provas de API sem expor o token', () => {
    const b = step({
      id: 'b',
      result: 'failed',
      blocks: [{ id: 'k', kind: 'api', phase: 'single', request: 'POST /api/pedido\nAuthorization: Bearer abcdef123456', response: '{"erro":true}', createdAt: '' }]
    });
    const text = buildBugDescription(session([b]), b);
    expect(text).toContain('{noformat}\nPOST /api/pedido\nAuthorization: Bearer abcd…(oculto)\n{noformat}');
    expect(text).not.toContain('abcdef123456');
    expect(text).toContain('{"erro":true}');
  });
});

describe('jiraFieldValue', () => {
  it('monta {id} ou [{id}] conforme o campo', () => {
    expect(jiraFieldValue({ id: 'priority', name: 'Prioridade' }, '3')).toEqual({ id: '3' });
    expect(jiraFieldValue({ id: 'components', name: 'Componentes', multiple: true }, ['10', '11'])).toEqual([{ id: '10' }, { id: '11' }]);
  });
});

describe('bug com vários passos', () => {
  it('um título e uma seção por falha, marcando os passos que falharam', () => {
    const a = step({ id: 'a', title: 'Abrir', result: 'failed', actual: 'Tela travou' });
    const b = step({ id: 'b', title: 'Preencher' });
    const c = step({ id: 'c', title: 'Gravar', result: 'failed', expected: 'Gravado', actual: 'Erro 500' });
    const d = step({ id: 'd', title: 'Imprimir' });
    const s = session([a, b, c, d]);
    expect(buildBugSummary(s, [c, a])).toBe('[DDWMISSI-T4026] 2 falhas: Tela travou; Erro 500');
    const text = buildBugDescription(s, [c, a]);
    expect(text).toContain('*Passos que falharam:* 1, 3');
    expect(text).toContain('# Abrir *(falhou)*\n# Preencher\n# Gravar *(falhou)*');
    expect(text).not.toContain('Imprimir');
    expect(text).toContain('h3. Falha 1: passo 1 - Abrir\nh4. Resultado esperado');
    expect(text).toContain('h3. Falha 2: passo 3 - Gravar\nh4. Resultado esperado\nGravado');
    expect(text).toContain('h4. Resultado obtido\nErro 500');
  });
});

describe('bug aberto de uma evidência de dev', () => {
  it('fala em comportamento esperado/atual e passo com problema', () => {
    const a = step({ id: 'a', title: 'Chamar a API de preço' });
    const text = buildBugDescription(session([a], { kind: 'dev', task: 'DDWMISSI-6147' }), a);
    expect(text).toContain('*Passo com problema:* 1');
    expect(text).toContain('h3. Comportamento esperado\n_(descreva o comportamento esperado)_');
    expect(text).toContain('h3. Comportamento atual');
    expect(text).toContain('_Aberto pelo Hub a partir da evidência de desenvolvimento._');
  });
});
