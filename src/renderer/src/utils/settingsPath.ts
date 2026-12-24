import { SETTINGS_SECTIONS, type SettingsTab } from '../components/settings/settingsSections';
import { getAppPage } from './appPages';

const SEPARATOR = ' › ';

/**
 * Caminho até uma seção, para textos que mandam a pessoa às Configurações: "Configurações › Karaf".
 * `detail` acrescenta o cartão ou campo. Onde couber um botão, prefira requestSettingsTab().
 */
export const settingsPath = (tab: SettingsTab, detail?: string): string =>
  [getAppPage('settings').label, SETTINGS_SECTIONS[tab].label, detail].filter(Boolean).join(SEPARATOR);
