import { describe, expect, it } from 'vitest';
import { APP_MODULE_IDS } from '../../../shared/appModules';
import { NAV_THEME_GROUPS } from '../components/header/headerNavConfig';
import { TOUR_STEPS } from '../components/onboarding/tourSteps';
import { applyFavoritesToNavGroups, applyRoleToNavGroups, filterMountedTabs, filterNavGroups, filterTourSteps, resolveFallbackTab, toggleModule } from './moduleVisibility';

const allButOne = (keep: string) => APP_MODULE_IDS.filter((id) => id !== keep);

describe('APP_MODULE_IDS', () => {
  it('bate com as páginas do Header, na mesma ordem', () => {
    expect(NAV_THEME_GROUPS.flatMap((group) => group.items.map((item) => item.id))).toEqual([...APP_MODULE_IDS]);
  });
});

describe('filterNavGroups', () => {
  it('sem módulos desligados mantém todos os grupos e páginas', () => {
    expect(filterNavGroups(NAV_THEME_GROUPS, [])).toEqual(NAV_THEME_GROUPS);
  });

  it('remove as páginas desligadas e o grupo que fica vazio', () => {
    const groups = filterNavGroups(NAV_THEME_GROUPS, ['database', 'db-backups', 'routines', 'terminal-servers', 'apm', 'integration-trace']);
    expect(groups.map((g) => g.id)).toEqual(['infra', 'obs', 'dev', 'qa']);
    expect(groups[0].items.map((i) => i.id)).toEqual(['env', 'containers', 'winthor', 'karaf']);
    expect(groups[1].items.map((i) => i.id)).toEqual(['logs']);
  });

  it('não altera os grupos originais', () => {
    filterNavGroups(NAV_THEME_GROUPS, ['env']);
    expect(NAV_THEME_GROUPS[0].items[0].id).toBe('env');
  });
});

describe('resolveFallbackTab', () => {
  it('mantém a aba quando ela continua ligada ou não é módulo', () => {
    expect(resolveFallbackTab('git', ['env'])).toBe('git');
    expect(resolveFallbackTab('settings', allButOne('quality'))).toBe('settings');
    expect(resolveFallbackTab('help', allButOne('quality'))).toBe('help');
  });

  it('leva para a primeira página ligada quando a atual foi desligada', () => {
    expect(resolveFallbackTab('env', ['env'])).toBe('containers');
    expect(resolveFallbackTab('apm', ['env', 'containers', 'winthor', 'terminal-servers', 'routines', 'karaf', 'logs', 'apm', 'integration-trace'])).toBe('database');
    expect(resolveFallbackTab('env', allButOne('quality-taut'))).toBe('quality-taut');
  });
});

describe('filterTourSteps', () => {
  it('tira do tour global os passos dos grupos ocultos', () => {
    const groups = filterNavGroups(NAV_THEME_GROUPS, ['quality', 'quality-regression', 'quality-runners', 'quality-taut', 'quality-testcomplete', 'quality-scenarios', 'issue-run', 'evidence', 'qa-jira-zephyr']);
    const targets = filterTourSteps(TOUR_STEPS, groups).map((s) => s.target);
    expect(targets).not.toContain('nav-qa');
    expect(targets).toContain('nav-infra');
    expect(targets).toContain(null);
    expect(targets).toContain('settings');
    expect(targets).toContain('nav-integrations');
  });
});

describe('filterMountedTabs', () => {
  it('desmonta páginas desligadas, mantendo Ajuda e Configurações', () => {
    const mounted = filterMountedTabs(new Set(['env', 'apm', 'help', 'settings']), ['apm']);
    expect([...mounted]).toEqual(['env', 'help', 'settings']);
  });

  it('devolve o mesmo Set quando nada está desligado', () => {
    const visited = new Set(['env']);
    expect(filterMountedTabs(visited, [])).toBe(visited);
  });
});

describe('toggleModule', () => {
  it('liga e desliga páginas', () => {
    expect(toggleModule([], 'apm', false)).toEqual(['apm']);
    expect(toggleModule(['apm', 'git'], 'apm', true)).toEqual(['git']);
  });

  it('não deixa desligar a última página ligada', () => {
    const disabled = allButOne('docs');
    expect(toggleModule(disabled, 'docs', false)).toEqual(disabled);
  });

  it('ignora ids que não são módulos', () => {
    expect(toggleModule([], 'settings', false)).toEqual([]);
  });
});

describe('applyRoleToNavGroups', () => {
  const idsOf = (groups: typeof NAV_THEME_GROUPS) => groups.flatMap((g) => g.items.map((i) => i.id)).sort();

  it('sem papel ou com "ambos" devolve os grupos como vieram', () => {
    expect(applyRoleToNavGroups(NAV_THEME_GROUPS, undefined)).toBe(NAV_THEME_GROUPS);
    expect(applyRoleToNavGroups(NAV_THEME_GROUPS, 'both')).toBe(NAV_THEME_GROUPS);
  });

  it('QA sobe o grupo de Qualidade e destaca regressivo, runners e TAUT, sem mudar a ordem das telas dele', () => {
    const groups = applyRoleToNavGroups(NAV_THEME_GROUPS, 'qa');
    expect(groups[0].id).toBe('qa');
    expect(groups[0].items.map((i) => i.id)).toEqual(NAV_THEME_GROUPS.find((g) => g.id === 'qa')!.items.map((i) => i.id));
    const recommended = groups.flatMap((g) => g.items).filter((i) => i.recommended).map((i) => i.id);
    expect(recommended).toEqual(['quality-regression', 'quality-taut', 'quality-runners']);
  });

  it('Dev destaca Ambiente, Karaf, Banco e Git e não muda o grupo de cima', () => {
    const groups = applyRoleToNavGroups(NAV_THEME_GROUPS, 'dev');
    expect(groups[0].id).toBe('infra');
    const recommended = groups.flatMap((g) => g.items).filter((i) => i.recommended).map((i) => i.id).sort();
    expect(recommended).toEqual(['database', 'env', 'git', 'karaf']);
  });

  it('nunca tira um módulo: só reordena e marca', () => {
    for (const role of ['dev', 'qa'] as const) {
      expect(idsOf(applyRoleToNavGroups(NAV_THEME_GROUPS, role))).toEqual(idsOf(NAV_THEME_GROUPS));
    }
  });

  it('não altera a lista original', () => {
    applyRoleToNavGroups(NAV_THEME_GROUPS, 'qa');
    expect(NAV_THEME_GROUPS[0].id).toBe('infra');
    expect(NAV_THEME_GROUPS.flatMap((g) => g.items).some((i) => i.recommended)).toBe(false);
  });
});

describe('applyFavoritesToNavGroups', () => {
  it('sem favorito visível, devolve os grupos como vieram', () => {
    expect(applyFavoritesToNavGroups(NAV_THEME_GROUPS, [])).toBe(NAV_THEME_GROUPS);
  });

  it('sobe os favoritos para o topo sem repetir a página no grupo de origem', () => {
    const groups = applyFavoritesToNavGroups(NAV_THEME_GROUPS, ['database', 'db-backups']);
    expect(groups[0].id).toBe('favorites');
    expect(groups[0].items.map((i) => i.id)).toEqual(['database', 'db-backups']);
    expect(groups.some((g) => g.id === 'data')).toBe(false);
    const ids = groups.flatMap((g) => g.items.map((i) => i.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});
