import { describe, expect, it } from 'vitest';
import { SETTINGS_SEARCH_INDEX } from './settingsSearchData';
import { normalizeSettingsTab, SETTINGS_SECTION_GROUPS, SETTINGS_SECTIONS } from './settingsSections';

describe('settingsSections', () => {
  it('mostra cada uma das 14 seções uma vez no menu', () => {
    const inMenu = SETTINGS_SECTION_GROUPS.flatMap((group) => group.sections);
    expect(inMenu).toHaveLength(14);
    expect([...inMenu].sort()).toEqual(Object.keys(SETTINGS_SECTIONS).sort());
  });

  it('leva os ids antigos para a seção atual', () => {
    expect(
      Object.fromEntries(['services', 'automation', 'logs', 'modules', 'winthor', 'karaf', 'xpto'].map((id) => [id, normalizeSettingsTab(id)]))
    ).toEqual({ services: 'debug', automation: 'debug', logs: 'debug', modules: 'appearance', winthor: 'routines', karaf: 'karaf', xpto: null });
  });

  it('a busca só aponta para seções que existem, sem repetir campo', () => {
    const ids = SETTINGS_SEARCH_INDEX.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(SETTINGS_SEARCH_INDEX.filter((entry) => !(entry.tab in SETTINGS_SECTIONS))).toEqual([]);
  });
});
