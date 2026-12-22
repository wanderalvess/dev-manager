import { describe, expect, it } from 'vitest';
import { buildZephyrExecutionBody, zephyrStepStatus } from './evidenceZephyrResult';
import type { EvidenceStep } from './evidenceTypes';

const step = (over: Partial<EvidenceStep>): EvidenceStep => ({ id: 'x', title: 'Passo', result: 'passed', createdAt: '2026-01-01T00:00:00Z', ...over } as EvidenceStep);

describe('buildZephyrExecutionBody', () => {
  it('monta Pass com resultado por passo quando todos passaram', () => {
    const body = buildZephyrExecutionBody([step({ result: 'passed' }), step({ result: 'passed', actual: 'Gravado' })]);
    expect(body.status).toBe('Pass');
    expect(body.scriptResults).toEqual([{ index: 0, status: 'Pass' }, { index: 1, status: 'Pass', comment: 'Gravado' }]);
    expect(body.comment).toContain('2 de 2 passos passaram');
  });

  it('monta Fail quando algum passo falhou', () => {
    const body = buildZephyrExecutionBody([step({ result: 'passed' }), step({ result: 'failed', actual: 'Erro 500' })]);
    expect(body.status).toBe('Fail');
    expect(body.scriptResults[1]).toEqual({ index: 1, status: 'Fail', comment: 'Erro 500' });
  });

  it('monta Blocked quando há passo bloqueado e nenhum reprovado', () => {
    const body = buildZephyrExecutionBody([step({ result: 'passed' }), step({ result: 'blocked', actual: 'Sem massa de teste' })]);
    expect(body.status).toBe('Blocked');
    expect(body.scriptResults).toEqual([{ index: 0, status: 'Pass' }, { index: 1, status: 'Blocked', comment: 'Sem massa de teste' }]);
    expect(body.comment).toBe('Evidência do Hub: 1 de 2 passos passaram, 1 bloqueado.');
  });

  it('o comentário usa singular e plural', () => {
    const one = buildZephyrExecutionBody([step({ result: 'passed' }), step({ result: 'failed' })]);
    expect(one.comment).toBe('Evidência do Hub: 1 de 2 passos passaram, 1 falhou.');
    const many = buildZephyrExecutionBody([step({ result: 'failed' }), step({ result: 'failed' }), step({ result: 'blocked' }), step({ result: 'blocked' })]);
    expect(many.comment).toBe('Evidência do Hub: 0 de 4 passos passaram, 2 falharam, 2 bloqueados.');
  });

  it('Fail tem prioridade sobre Blocked, no geral e no passo duplicado', () => {
    expect(buildZephyrExecutionBody([step({ result: 'blocked' }), step({ result: 'failed' })]).status).toBe('Fail');
    const dup = buildZephyrExecutionBody([step({ result: 'blocked', zephyrIndex: 0 }), step({ result: 'failed', zephyrIndex: 0 })]);
    expect(dup.scriptResults).toEqual([{ index: 0, status: 'Fail' }]);
  });

  it('recusa publicar com passo pendente', () => {
    expect(() => buildZephyrExecutionBody([step({ result: 'passed' }), step({ result: 'pending' })])).toThrow(/1 passo pendente/);
  });

  it('recusa evidência sem passos', () => {
    expect(() => buildZephyrExecutionBody([])).toThrow(/não tem passos/);
  });

  it('usa o índice do Zephyr dos passos importados, ignora passos manuais e junta duplicados', () => {
    const body = buildZephyrExecutionBody([
      step({ result: 'passed', zephyrIndex: 1 }),
      step({ result: 'passed' }),
      step({ result: 'passed', zephyrIndex: 0, actual: 'a' }),
      step({ result: 'failed', zephyrIndex: 0, actual: 'b' })
    ]);
    expect(body.scriptResults).toEqual([
      { index: 0, status: 'Fail', comment: 'a\nb' },
      { index: 1, status: 'Pass' }
    ]);
    expect(body.status).toBe('Fail');
  });

  it('na conferência, cada passo mostra o status do próprio índice e o passo criado à mão fica de fora', () => {
    const steps = [step({ result: 'failed', zephyrIndex: 1 }), step({ result: 'passed' }), step({ result: 'passed', zephyrIndex: 0 })];
    const body = buildZephyrExecutionBody(steps);
    expect(steps.map((_, i) => zephyrStepStatus(steps, i, body))).toEqual(['Fail', null, 'Pass']);
    const manual = [step({ result: 'passed' }), step({ result: 'failed' })];
    expect(manual.map((_, i) => zephyrStepStatus(manual, i, buildZephyrExecutionBody(manual)))).toEqual(['Pass', 'Fail']);
  });

  it('vincula os bugs dos passos à execução, sem repetir', () => {
    const body = buildZephyrExecutionBody([step({ result: 'failed', bugKey: 'DDWMISSI-9' }), step({ result: 'failed', bugKey: 'DDWMISSI-9' }), step({ result: 'passed' })]);
    expect(body.issueLinks).toEqual(['DDWMISSI-9']);
    expect(buildZephyrExecutionBody([step({ result: 'passed' })]).issueLinks).toBeUndefined();
  });
});
