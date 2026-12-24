import { describe, it, expect } from 'vitest';
import {
  buildDefaultVariables,
  onlyOracleConnections,
  resolveConnectionId,
  computeInitialExpandedSteps,
  toggleStepId,
  getAssertionBadgeLabel,
  getAssertionRowClass,
  mergeVariableEdits,
  resolveRunnerVariables
} from './qaRunnerUtils';

const makeResult = (flags: boolean[]): any => ({
  stepResults: flags.map((success, i) => ({ stepId: `s${i}`, success, assertions: [] }))
});

describe('qaRunnerUtils', () => {
  it('converte variáveis padrão em strings', () => {
    expect(buildDefaultVariables({ defaultVariables: { a: 1, b: 'x' } } as any)).toEqual({
      a: '1',
      b: 'x'
    });
    expect(buildDefaultVariables({} as any)).toEqual({});
  });

  it('prefere conexão Oracle, depois a primeira disponível', () => {
    const oracle = onlyOracleConnections([{ id: 'p', type: 'postgres' }, { id: 'o', type: 'oracle' }, { id: 'o2', type: 'oracle' }] as any);
    expect(oracle.map((c) => c.id)).toEqual(['o', 'o2']);
    expect(onlyOracleConnections(undefined)).toEqual([]);
    expect(resolveConnectionId(oracle, '')).toBe('o');
    expect(resolveConnectionId(oracle, 'o2')).toBe('o2');
    expect(resolveConnectionId(oracle, 'p')).toBe('o');
    expect(resolveConnectionId([], 'p')).toBe('');
  });

  it('expande apenas falhas, ou todos quando não há falhas', () => {
    expect([...computeInitialExpandedSteps(makeResult([true, false]))]).toEqual(['s1']);
    expect([...computeInitialExpandedSteps(makeResult([true, true]))]).toEqual(['s0', 's1']);
  });

  it('o payload colado vale mais que o exemplo do template, e o digitado vale mais que os dois', () => {
    const template = { defaultVariables: { codFilial: '1', numCupom: '4387', serie: 'A' } } as any;
    expect(resolveRunnerVariables(template, '{"numCupom": 271454}', {})).toMatchObject({ codFilial: '1', numCupom: '271454', serie: 'A' });
    expect(resolveRunnerVariables(template, '{"filial": 3, "numNota": 9}', {})).toMatchObject({ codFilial: '3', numCupom: '9' });
    expect(resolveRunnerVariables(template, '{"numCupom": 271454}', { numCupom: '7' }).numCupom).toBe('7');
    expect(resolveRunnerVariables(template, '{incompleto', {}).numCupom).toBe('4387');
  });

  it('guarda só o que o QA mudou nos binds; removido não volta com o exemplo', () => {
    const shown = { a: '1', b: '2' };
    const edits = mergeVariableEdits({}, shown, { a: '1', c: '3' });
    expect(edits).toEqual({ c: '3', b: null });
    expect(resolveRunnerVariables({ defaultVariables: shown } as any, '', edits)).toEqual({ a: '1', c: '3' });
  });

  it('alterna id sem mutar o conjunto original', () => {
    const base = new Set(['a']);
    expect([...toggleStepId(base, 'b')]).toEqual(['a', 'b']);
    expect([...toggleStepId(base, 'a')]).toEqual([]);
    expect([...base]).toEqual(['a']);
  });

  it('mapeia status de asserção', () => {
    expect(getAssertionBadgeLabel('passed')).toBe('Aprovado');
    expect(getAssertionBadgeLabel('failed')).toBe('Reprovado');
    expect(getAssertionBadgeLabel('warning')).toBe('Alerta');
    expect(getAssertionRowClass('failed')).toContain('danger');
  });
});
