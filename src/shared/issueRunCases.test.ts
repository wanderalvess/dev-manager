import { describe, expect, it } from 'vitest';
import type { IssueRunCase } from './issueRun';
import { environmentLabel, isValidRunVersion, markInCycle, mergeIssueCases, normalizeCaseKeys, omitKeys, parseCycleKey } from './issueRunCases';

const kase = (key: string, over: Partial<IssueRunCase> = {}): IssueRunCase => ({ key, name: key, selected: false, ...over });

describe('normalizeCaseKeys', () => {
  it('põe em maiúsculas, tira vazias e repetidas e mantém a ordem', () => {
    expect(normalizeCaseKeys([' win-t2 ', '', 'WIN-T1', 'win-t2', '  '])).toEqual(['WIN-T2', 'WIN-T1']);
  });
});

describe('parseCycleKey', () => {
  it('aceita PROJ-C123 em qualquer caixa, vazio limpa e o resto é inválido', () => {
    expect(parseCycleKey(' win-c45 ')).toBe('WIN-C45');
    expect(parseCycleKey('')).toBe('');
    expect(parseCycleKey('   ')).toBe('');
    expect(parseCycleKey('WIN-T45')).toBeNull();
    expect(parseCycleKey('WIN-1234')).toBeNull();
    expect(parseCycleKey('45')).toBeNull();
  });
});

describe('isValidRunVersion', () => {
  it('aceita versão com 3 ou 4 números e recusa o resto', () => {
    expect(isValidRunVersion({ version: '38.0.0.172' })).toBe(true);
    expect(isValidRunVersion({ version: '38.0.0' })).toBe(true);
    expect(isValidRunVersion({ version: '38.0' })).toBe(false);
    expect(isValidRunVersion({ version: '38.0.0.x' })).toBe(false);
    expect(isValidRunVersion({ version: '' })).toBe(false);
  });
});

describe('environmentLabel', () => {
  it('monta o texto do ambiente com a rotina quando há', () => {
    expect(environmentLabel({ version: '38.0.0.172', routine: '316' })).toBe('Versão 38.0.0.172 (rotina 316)');
    expect(environmentLabel({ version: '38.0.0.172' })).toBe('Versão 38.0.0.172');
    expect(environmentLabel(undefined)).toBeUndefined();
  });
});

describe('mergeIssueCases', () => {
  it('acrescenta os novos desmarcados e não mexe nos que já estão', () => {
    const existing = [kase('WIN-T3', { selected: true, manual: true }), kase('WIN-T1', { selected: true })];
    const merged = mergeIssueCases(existing, [{ key: 'win-t1', name: 'outro nome' }, { key: 'WIN-T2', name: 'Cancelar' }, { key: '', name: 'vazio' }]);
    expect(merged.map((c) => [c.key, c.selected])).toEqual([['WIN-T3', true], ['WIN-T1', true], ['WIN-T2', false]]);
    expect(merged[1].name).toBe('WIN-T1');
    expect(merged[2].name).toBe('Cancelar');
  });

  it('usa a chave como nome quando o Zephyr não devolve um', () => {
    expect(mergeIssueCases([], [{ key: 'WIN-T9', name: '' }])[0].name).toBe('WIN-T9');
  });
});

describe('markInCycle', () => {
  it('marca true e false conforme o ciclo', () => {
    expect(markInCycle([kase('WIN-T1'), kase('WIN-T2')], ['win-t1']).map((c) => c.inCycle)).toEqual([true, false]);
  });

  it('sem lista (ciclo ilegível ou removido) deixa o campo indefinido, sem a chave', () => {
    const out = markInCycle([kase('WIN-T1', { inCycle: true })], undefined);
    expect(out[0].inCycle).toBeUndefined();
    expect('inCycle' in out[0]).toBe(false);
  });
});

describe('omitKeys', () => {
  it('devolve uma cópia sem as chaves e não altera o original', () => {
    const original = kase('WIN-T1', { sessionId: 's', error: 'x' });
    const copy = omitKeys(original, 'sessionId', 'error');
    expect(copy).toEqual({ key: 'WIN-T1', name: 'WIN-T1', selected: false });
    expect(original.sessionId).toBe('s');
  });
});
