import { describe, expect, it } from 'vitest';
import {
  getBundleRowClass,
  getBundleStateBadgeClass,
  getBundleStateDotClass,
  isAllVisibleSelected,
  resolveKarafBundleTableView,
  shouldShowSymbolicName
} from './karafBundleTableView';

describe('resolveKarafBundleTableView', () => {
  const base = { isLoading: false, filteredCount: 0, totalCount: 0, karafStatus: 'ONLINE' as const };

  it('prioriza loading', () => {
    expect(resolveKarafBundleTableView({ ...base, isLoading: true, filteredCount: 3 })).toBe('loading');
  });
  it('mostra tabela quando há itens filtrados', () => {
    expect(resolveKarafBundleTableView({ ...base, filteredCount: 2, totalCount: 5 })).toBe('table');
  });
  it('distingue offline, starting e vazio', () => {
    expect(resolveKarafBundleTableView({ ...base, karafStatus: 'OFFLINE' })).toBe('offline');
    expect(resolveKarafBundleTableView({ ...base, karafStatus: 'STARTING' })).toBe('starting');
    expect(resolveKarafBundleTableView({ ...base, karafStatus: 'OFFLINE', totalCount: 4 })).toBe('empty');
    expect(resolveKarafBundleTableView(base)).toBe('empty');
  });
});

describe('seleção', () => {
  it('detecta todos selecionados', () => {
    expect(isAllVisibleSelected([], new Set())).toBe(false);
    expect(isAllVisibleSelected([{ id: '1' }, { id: '2' }], new Set(['1', '2', '9']))).toBe(true);
  });
  it('mesma quantidade com ids diferentes não é "todos marcados"', () => {
    expect(isAllVisibleSelected([{ id: '1' }, { id: '2' }], new Set(['1', '9']))).toBe(false);
  });
});

describe('estilos de estado', () => {
  it('mapeia badge e ponto', () => {
    expect(getBundleStateBadgeClass('Active')).toContain('success');
    expect(getBundleStateBadgeClass('Resolved')).toContain('warning');
    expect(getBundleStateBadgeClass('Installed')).toContain('info');
    expect(getBundleStateBadgeClass('Unknown')).toContain('bg-muted');
    expect(getBundleStateDotClass('Active')).toBe('bg-success');
    expect(getBundleStateDotClass('Resolved')).toBe('bg-warning');
    expect(getBundleStateDotClass('Unknown')).toBe('bg-info');
  });
  it('classe da linha', () => {
    expect(getBundleRowClass(true)).toContain('bg-primary/5');
    expect(getBundleRowClass(false)).toContain('hover:bg-muted/40');
  });
});

describe('shouldShowSymbolicName', () => {
  it('oculta quando vazio ou igual ao nome', () => {
    expect(shouldShowSymbolicName({ name: 'a', symbolicName: undefined })).toBe(false);
    expect(shouldShowSymbolicName({ name: 'a', symbolicName: 'a' })).toBe(false);
    expect(shouldShowSymbolicName({ name: 'a', symbolicName: 'b' })).toBe(true);
  });
});
