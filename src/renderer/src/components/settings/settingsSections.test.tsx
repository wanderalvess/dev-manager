import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { AppSettings } from '../../../../shared/types';
import { ThemeProvider } from '../../context/ThemeContext';
import { getAppPage } from '../../utils/appPages';
import { SettingsSectionContent, type SettingsSectionContentProps } from './SettingsSectionContent';
import { SETTINGS_SEARCH_INDEX } from './settingsSearchData';
import { normalizeSettingsTab, SETTINGS_SECTION_GROUPS, SETTINGS_SECTIONS, type SettingsTab } from './settingsSections';

const noop = () => undefined;

/** Monta a seção como a tela monta, com configurações vazias e os hooks no estado inicial. */
const renderSection = (tab: SettingsTab): string => {
  const props = {
    tab,
    settings: {} as AppSettings,
    setSettings: noop,
    paths: { pathStatuses: {}, lastDetection: null, dismissDetection: noop, validateSinglePath: noop },
    launcher: { launcherRows: [] },
    lists: {},
    llm: { editingLlmProvider: null, llmTestResults: {}, isTestingLlmId: null },
    envProfiles: { newEnvironmentProfileLabel: '' },
    importExport: { fileInputRef: { current: null } },
    setup: { checklist: [] },
    statuses: {},
    onOpenSection: noop,
    onNavigate: noop
  };
  return renderToStaticMarkup(
    <ThemeProvider>
      <SettingsSectionContent {...(props as unknown as SettingsSectionContentProps)} />
    </ThemeProvider>
  );
};

beforeAll(() => {
  vi.stubGlobal('window', {});
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: noop });
});
afterAll(() => vi.unstubAllGlobals());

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

  it('a busca só aponta para seções e telas que existem, sem repetir campo', () => {
    const ids = SETTINGS_SEARCH_INDEX.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(SETTINGS_SEARCH_INDEX.filter((entry) => !(entry.tab in SETTINGS_SECTIONS))).toEqual([]);
    expect(SETTINGS_SEARCH_INDEX.filter((entry) => entry.page && !getAppPage(entry.page))).toEqual([]);
  });

  it.each(Object.keys(SETTINGS_SECTIONS) as SettingsTab[])('todo campo que a busca promete em "%s" está na seção', (tab) => {
    const html = renderSection(tab);
    expect(html).not.toBe('');
    const missing = SETTINGS_SEARCH_INDEX.filter((entry) => entry.tab === tab && !entry.page && !html.includes(`id="${entry.id}"`));
    expect(missing.map((entry) => entry.id)).toEqual([]);
  });
});
