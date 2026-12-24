import React from 'react';
import type { AppSettings } from '../../../../../shared/types';
import { SettingsCard } from '../SettingsCard';
import { StartTabSelect } from './StartTabSelect';

interface StartTabSettingsCardProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
}

/** Aparência → Tela ao entrar: para onde o botão Entrar no Hub da tela de início leva. */
export const StartTabSettingsCard: React.FC<StartTabSettingsCardProps> = ({ settings, setSettings }) => (
  <SettingsCard
    id="field-startTab"
    title={<label htmlFor="settings-start-tab-select">Tela ao entrar</label>}
    description="Para onde o botão Entrar no Hub leva."
  >
    <StartTabSelect
      id="settings-start-tab-select"
      value={settings.startTab ?? ''}
      onChange={(tab) => setSettings((prev) => ({ ...prev, startTab: tab }))}
      disabledModules={settings.disabledModules ?? []}
      look="field"
    />
  </SettingsCard>
);
