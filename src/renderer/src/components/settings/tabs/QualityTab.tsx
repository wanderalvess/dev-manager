import React from 'react';
import type { AppSettings } from '../../../../../shared/types';
import { SETTINGS_CARDS_3 } from '../SettingsCard';
import { QualityTautPanel } from '../quality/QualityTautPanel';
import { QualitySpikePanel } from '../quality/QualitySpikePanel';
import { QualityEvidencePanel } from '../quality/QualityEvidencePanel';

interface QualityTabProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  renderPathStatusBadge: (field: keyof AppSettings) => React.ReactNode;
  validateSinglePath: (field: keyof AppSettings, value: string) => Promise<void>;
  handleBrowseDirectory: (field: keyof AppSettings) => Promise<void>;
  onNavigate?: (page: string) => void;
}

// `settings.qualitySources` (fontes de teste das versões antigas) não tem mais tela: nada no Hub lia aquele cadastro.
// O que já estava salvo continua no config.json e na exportação.
export const QualityTab: React.FC<QualityTabProps> = ({
  settings,
  setSettings,
  renderPathStatusBadge,
  validateSinglePath,
  handleBrowseDirectory,
  onNavigate
}) => (
  <div className={SETTINGS_CARDS_3} id="field-quality">
    <QualityTautPanel
      className="@4xl:col-span-2"
      settings={settings}
      setSettings={setSettings}
      renderPathStatusBadge={renderPathStatusBadge}
      validateSinglePath={validateSinglePath}
      handleBrowseDirectory={handleBrowseDirectory}
    />
    <QualityEvidencePanel settings={settings} onNavigate={onNavigate} />
    <QualitySpikePanel className="@4xl:col-span-2" settings={settings} setSettings={setSettings} />
  </div>
);
