import { describe, expect, it, vi } from 'vitest';
import { APP_MODULE_IDS } from '../../../shared/appModules';
import { getTabInfo } from '../components/app/tabs/tabInfo';
import { APP_PAGES, getAppPage } from './appPages';
import { buildQuickLauncherItems } from './quickLauncherItems';

const ALL_IDS = [...APP_MODULE_IDS, 'integrations', 'settings', 'help'];

const search = (term: string) =>
  buildQuickLauncherItems({
    search: term,
    routines: [],
    projects: [],
    onNavigate: vi.fn(),
    onRefreshAll: vi.fn(),
    onClose: vi.fn(),
    onLaunchError: vi.fn(),
    launchRoutine: vi.fn()
  });

describe('APP_PAGES', () => {
  it('tem todo módulo e toda página do sistema, sem repetir', () => {
    expect(APP_PAGES.map((page) => page.id)).toEqual(ALL_IDS);
  });

  it('não repete nome nem atalho', () => {
    const labels = APP_PAGES.map((page) => page.label);
    const shortcuts = APP_PAGES.flatMap((page) => page.shortcut ?? []);
    expect(new Set(labels).size).toBe(labels.length);
    expect(new Set(shortcuts).size).toBe(shortcuts.length);
  });

  it('tem descrição de uma linha que não começa pelo nome da tela', () => {
    for (const { label, description } of APP_PAGES) {
      expect(description.length, label).toBeGreaterThan(0);
      expect(description.length, label).toBeLessThanOrEqual(60);
      expect(description.startsWith(label), label).toBe(false);
    }
  });

  it('aba e busca rápida usam o mesmo nome', () => {
    const titles = new Map(search('').map((item) => [item.id, item.title]));
    for (const id of ALL_IDS) {
      expect(getTabInfo(id)?.label, id).toBe(getAppPage(id)?.label);
      expect(titles.get(`act-${id}`), id).toBe(getAppPage(id)?.label);
    }
  });

  it('acha a tela pelo nome e por todo termo de busca', () => {
    for (const page of APP_PAGES) {
      for (const term of [page.label, ...page.keywords]) {
        expect(search(term).map((item) => item.id), term).toContain(`act-${page.id}`);
      }
    }
  });

  it('põe em primeiro a tela que tinha o nome antigo digitado', () => {
    expect(search('Catálogo de Rotinas')[0].id).toBe('act-routines');
    expect(search('Documentação Semântica')[0].id).toBe('act-docs');
    expect(search('Validação de Cenários')[0].id).toBe('act-quality-scenarios');
  });

  it('id desconhecido não devolve tela', () => {
    expect(getAppPage('constructor')).toBeUndefined();
  });
});
