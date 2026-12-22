import { describe, expect, it } from 'vitest';
import { buildCreateCasesArgs, cycleProblems, parseCaseKeys, parsePublishResult, projectKeyOf, publishProblems, type ZephyrCaseDraft, type ZephyrPublishInput } from './zephyrCases';

const makeCase = (over: Partial<ZephyrCaseDraft> = {}): ZephyrCaseDraft => ({ id: 'a', name: 'Venda', objective: '', precondition: '', steps: [{ description: 'Abrir', testData: '', expectedResult: 'Abre' }], ...over });
const makeInput = (over: Partial<ZephyrPublishInput> = {}): ZephyrPublishInput => ({ serverId: 's', projectKey: 'PROJ', issueKey: 'PROJ-1', folder: '', priority: '', customFields: {}, cases: [makeCase()], ...over });
const jornada = { name: 'Jornada', type: 'MULTI_CHOICE_SELECT_LIST', required: true, options: ['Caixa'] };

describe('zephyrCases', () => {
  it('tira o projeto da issue e separa as chaves digitadas', () => {
    expect(projectKeyOf('PROJ-5712')).toBe('PROJ');
    expect(parseCaseKeys('proj-t1, PROJ-T2\nPROJ-T1 xyz')).toEqual({ keys: ['PROJ-T1', 'PROJ-T2'], invalid: ['XYZ'] });
  });

  it('aponta o que falta antes de enviar', () => {
    expect(publishProblems(makeInput({ customFields: { Jornada: ['Caixa'] } }), [jornada])).toEqual([]);
    expect(publishProblems(makeInput(), [jornada])).toEqual(['Preencha o campo Jornada.']);
    const bad = publishProblems(makeInput({ folder: 'Vendas', cases: [makeCase({ steps: [{ description: 'x', testData: '', expectedResult: '' }] }), makeCase({ id: 'b', name: 'venda' })] }), []);
    expect(bad).toHaveLength(3);
    expect(cycleProblems({ serverId: 's', projectKey: 'PROJ', issueKey: '', name: '', folder: '', caseKeys: ['X'], customFields: {} }, [])).toHaveLength(2);
  });

  it('manda só o que foi preenchido e vincula a issue', () => {
    const args = buildCreateCasesArgs(makeInput({ customFields: { Jornada: ['Caixa'], Obs: ' ' } }), 'C:/w');
    expect(args).toEqual({ projectKey: 'PROJ', workspacePath: 'C:/w', cases: [{ name: 'Venda', issueLinks: ['PROJ-1'], customFields: { Jornada: ['Caixa'] }, steps: [{ description: 'Abrir', expectedResult: 'Abre' }] }] });
  });

  it('liga criados e falhas aos casos da tela e recusa resposta estranha', () => {
    const cases = [makeCase(), makeCase({ id: 'b', name: 'Troca' })];
    const r = parsePublishResult({ created: [{ index: 2, item: 'Caso 2', key: 'PROJ-T9' }], failed: [{ index: 1, error: 'HTTP 500' }] }, cases);
    expect(r).toEqual({ success: true, created: [{ id: 'b', key: 'PROJ-T9', name: 'Troca' }], failed: [{ id: 'a', name: 'Venda', error: 'HTTP 500' }], warnings: [] });
    expect(() => parsePublishResult({}, cases)).toThrow(/Confira no Zephyr/);
  });

  it('sem a posição, liga pelo nome; sem resposta, manda conferir antes de reenviar', () => {
    const cases = [makeCase(), makeCase({ id: 'b', name: 'Troca' })];
    const r = parsePublishResult({ created: [{ item: 'Troca', key: 'PROJ-T9' }, { key: 'PROJ-T10' }] }, cases);
    expect(r.created).toEqual([{ id: 'b', key: 'PROJ-T9', name: 'Troca' }]);
    expect(r.failed).toEqual([{ id: 'a', name: 'Venda', error: expect.stringMatching(/Confira no Zephyr/) }]);
    expect(r.warnings).toEqual([expect.stringContaining('PROJ-T10')]);
  });

  it('nenhum caso criado conta como falha no uso', () => {
    expect(parsePublishResult({ created: [], failed: [{ index: 1, error: 'HTTP 500' }] }, [makeCase()]).success).toBe(false);
  });
});
