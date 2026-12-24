import { describe, it, expect } from 'vitest';
import { APP_MODULE_IDS } from '../../../shared/appModules';
import { getAppPage } from './appPages';
import { HELP_OVERVIEW_STEPS } from './helpOverviewSteps';
import { getModuleSearchSources, HELP_OVERVIEW_MODULES, HELP_QA_CARD_ID, helpModuleCardId } from './helpOverviewModules';
import { HELP_OVERVIEW_ROLES } from './helpOverviewRoles';
import { buildHelpSearchIndex, searchHelp } from './helpSearch';

describe('dados da visão geral da Ajuda', () => {
  it('traz todos os módulos do menu, sem Configurações nem a própria Ajuda', () => {
    const ids = HELP_OVERVIEW_MODULES.map((m) => m.id);
    for (const id of APP_MODULE_IDS) expect(ids).toContain(id);
    expect(ids).not.toContain('settings');
    expect(ids).not.toContain('help');
  });

  it('as telas de Qualidade abrem o mesmo cartão; as outras, o próprio', () => {
    expect(helpModuleCardId('evidence')).toBe(HELP_QA_CARD_ID);
    expect(helpModuleCardId('karaf')).toBe('help-module-karaf');
  });

  it('leva cada passo e cada atalho por papel a uma tela que existe', () => {
    const targets = [...HELP_OVERVIEW_STEPS, ...HELP_OVERVIEW_ROLES.flatMap((role) => role.links)].map((item) => item.navTarget);
    for (const target of targets) expect(getAppPage(target as string)).toBeDefined();
  });

  it('a busca acha qualquer módulo pelo nome', () => {
    const index = buildHelpSearchIndex({ faqs: [], modules: getModuleSearchSources(), shortcuts: [] });
    for (const page of HELP_OVERVIEW_MODULES) expect(searchHelp(index, page.label).map((entry) => entry.moduleId)).toContain(page.id);
  });
});
