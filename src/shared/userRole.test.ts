import { describe, expect, it } from 'vitest';
import { APP_MODULE_IDS } from './appModules';
import { ROLE_FOCUS_MODULES, USER_ROLES, isFocusModule, normalizeUserRole } from './userRole';

describe('normalizeUserRole', () => {
  it('aceita só os papéis conhecidos', () => {
    expect(normalizeUserRole('dev')).toBe('dev');
    expect(normalizeUserRole('qa')).toBe('qa');
    expect(normalizeUserRole('both')).toBe('both');
  });

  it('devolve undefined para qualquer outra coisa (papel ainda não escolhido)', () => {
    for (const v of [undefined, null, '', 'admin', 'DEV', 1, {}]) expect(normalizeUserRole(v)).toBeUndefined();
  });
});

describe('ROLE_FOCUS_MODULES', () => {
  it('só aponta para módulos que existem', () => {
    for (const role of USER_ROLES) {
      for (const id of ROLE_FOCUS_MODULES[role]) expect(APP_MODULE_IDS as readonly string[]).toContain(id);
    }
  });

  it('Dev e QA não destacam os mesmos módulos', () => {
    const overlap = ROLE_FOCUS_MODULES.dev.filter((id) => ROLE_FOCUS_MODULES.qa.includes(id));
    expect(overlap).toEqual([]);
  });
});

describe('isFocusModule', () => {
  it('destaca conforme o papel', () => {
    expect(isFocusModule('qa', 'quality-taut')).toBe(true);
    expect(isFocusModule('qa', 'karaf')).toBe(false);
    expect(isFocusModule('dev', 'karaf')).toBe(true);
  });

  it('sem papel ou com "ambos" nada é destacado', () => {
    expect(isFocusModule(undefined, 'karaf')).toBe(false);
    expect(isFocusModule('both', 'karaf')).toBe(false);
  });
});
