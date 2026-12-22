import { describe, expect, it } from 'vitest';
import type { EvidenceResult, EvidenceSummary } from '../../../shared/evidenceTypes';
import type { IssueRunCase } from '../../../shared/issueRun';
import { caseChip, caseProgressText, casesWithoutEvidence, casesWithoutSteps, defaultStepId, neighborCaseKey, pendingHint, pendingStepsTotal, resolveSelectedStep, runnableCases } from './issueRunRun';

const summary = (total: number, passed: number, failed = 0, blocked = 0): EvidenceSummary => {
  const pending = total - passed - failed - blocked;
  const verdict: EvidenceResult = failed ? 'failed' : blocked ? 'blocked' : total > 0 && pending === 0 ? 'passed' : 'pending';
  return { total, passed, failed, blocked, pending, verdict };
};
const makeCase = (key: string, over: Partial<IssueRunCase> = {}): IssueRunCase => ({ key, name: key, selected: true, sessionId: `s-${key}`, ...over });
const step = (id: string, result: EvidenceResult) => ({ id, result });

describe('runnableCases', () => {
  it('só os marcados e com evidência criada', () => {
    const cases = [makeCase('A'), makeCase('B', { selected: false }), makeCase('C', { sessionId: undefined })];
    expect(runnableCases({ cases }).map((c) => c.key)).toEqual(['A']);
  });
});

describe('caseProgressText', () => {
  it('mostra passos feitos e prints', () => {
    expect(caseProgressText({ summary: summary(5, 2), prints: 2 })).toBe('2 de 5 passos · 2 prints');
    expect(caseProgressText({ summary: summary(4, 0) })).toBe('0 de 4 passos');
    expect(caseProgressText({ summary: summary(1, 1), prints: 1 })).toBe('1 de 1 passo · 1 print');
  });
  it('sem resumo ou sem passos', () => {
    expect(caseProgressText({})).toBe('Sem passos');
    expect(caseProgressText({ summary: summary(0, 0) })).toBe('Sem passos');
  });
});

describe('caseChip', () => {
  it('usa o veredito quando todos os passos têm resultado', () => {
    expect(caseChip({ summary: summary(3, 3) }, false)).toEqual({ label: 'Aprovado', tone: 'success' });
    expect(caseChip({ summary: summary(3, 2, 1) }, false)).toEqual({ label: 'Reprovado', tone: 'danger' });
    expect(caseChip({ summary: summary(3, 2, 0, 1) }, true)).toEqual({ label: 'Bloqueado', tone: 'warning' });
  });
  it('em execução quando é o aberto ou já tem resultado parcial; senão pendente', () => {
    expect(caseChip({ summary: summary(3, 0) }, true).label).toBe('Em execução');
    expect(caseChip({ summary: summary(3, 1) }, false).label).toBe('Em execução');
    expect(caseChip({ summary: summary(3, 0) }, false)).toEqual({ label: 'Pendente', tone: 'muted' });
    expect(caseChip({}, false).label).toBe('Pendente');
  });
});

describe('pendingStepsTotal e pendingHint', () => {
  it('soma os pendentes e escreve o texto do rodapé', () => {
    expect(pendingStepsTotal([{ summary: summary(3, 1) }, { summary: summary(4, 0) }, {}])).toBe(6);
    expect(pendingHint(7)).toBe('Faltam 7 passos para liberar o envio');
    expect(pendingHint(1)).toBe('Falta 1 passo para liberar o envio');
    expect(pendingHint(0)).toBe('Todos os passos têm resultado');
  });
  it('caso sem passos ou sem evidência também impede o envio', () => {
    expect(casesWithoutSteps([{ summary: summary(0, 0) }, { summary: summary(2, 2) }, {}])).toBe(1);
    expect(pendingHint(0, 1)).toBe('1 caso sem passos impede o envio');
    expect(pendingHint(0, 0, 2)).toBe('2 casos sem evidência impedem o envio');
    expect(pendingHint(3, 1, 1)).toBe('Faltam 3 passos para liberar o envio');
  });
  it('acha os marcados que ficaram sem evidência', () => {
    const cases = [makeCase('A'), makeCase('B', { sessionId: undefined, error: 'x' }), makeCase('C', { sessionId: undefined, selected: false })];
    expect(casesWithoutEvidence({ cases }).map((c) => c.key)).toEqual(['B']);
  });
});

describe('seleção de passo', () => {
  const steps = [step('a', 'passed'), step('b', 'pending'), step('c', 'pending')];
  it('começa no primeiro sem resultado, ou no primeiro se todos têm', () => {
    expect(defaultStepId(steps)).toBe('b');
    expect(defaultStepId([step('a', 'passed'), step('b', 'failed')])).toBe('a');
    expect(defaultStepId([])).toBeUndefined();
  });
  it('mantém o selecionado enquanto existir', () => {
    expect(resolveSelectedStep(steps, 'c')).toBe('c');
    expect(resolveSelectedStep(steps, 'zzz')).toBe('b');
    expect(resolveSelectedStep(steps, undefined)).toBe('b');
  });
});

describe('neighborCaseKey', () => {
  const cases = [{ key: 'A' }, { key: 'B' }, { key: 'C' }];
  it('anda para os lados e para nas pontas', () => {
    expect(neighborCaseKey(cases, 'B', -1)).toBe('A');
    expect(neighborCaseKey(cases, 'B', 1)).toBe('C');
    expect(neighborCaseKey(cases, 'A', -1)).toBeUndefined();
    expect(neighborCaseKey(cases, 'C', 1)).toBeUndefined();
  });
  it('sem caso aberto, "próximo" vai ao primeiro', () => {
    expect(neighborCaseKey(cases, undefined, 1)).toBe('A');
  });
});
