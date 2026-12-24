import { describe, expect, it } from 'vitest';
import { SIDEBAR_WIDTH, clampSidebarWidth } from './useDatabaseLayout';

describe('largura da lateral do Banco', () => {
  it('fica entre o mínimo e o máximo', () => {
    expect(clampSidebarWidth(10)).toBe(SIDEBAR_WIDTH.min);
    expect(clampSidebarWidth(5000)).toBe(SIDEBAR_WIDTH.max);
    expect(clampSidebarWidth(300.4)).toBe(300);
  });

  it('sem valor salvo (0) ou com lixo volta ao padrão', () => {
    expect(clampSidebarWidth(0)).toBe(SIDEBAR_WIDTH.initial);
    expect(clampSidebarWidth(Number.NaN)).toBe(SIDEBAR_WIDTH.initial);
  });
});
