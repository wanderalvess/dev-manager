import React from 'react';
import type { AppSettings } from '../../../../../shared/types';
import { SETTINGS_INPUT_CLASS, SettingsCard, SettingsField } from '../SettingsCard';

interface QualitySpikePanelProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  className?: string;
}

/** Logo da capa e rodapé do documento de Spike (Evidências → Spikes). */
export const QualitySpikePanel: React.FC<QualitySpikePanelProps> = ({ settings, setSettings, className }) => (
  <SettingsCard
    id="field-spikeDocument"
    title="Documento de Spike"
    description={'Ficam só nesta máquina. Em branco, o documento sai sem logo e com o rodapé "Gerado pelo Hub Manager".'}
    className={className}
  >
    <SettingsField label="Logo da capa" htmlFor="spike-logo-path" optional hint="Caminho de uma imagem PNG ou JPG de até 1 MB.">
      <input
        id="spike-logo-path"
        value={settings.spikeLogoPath ?? ''}
        onChange={(e) => setSettings((prev) => ({ ...prev, spikeLogoPath: e.target.value }))}
        placeholder="Ex: C:\Imagens\logo.png"
        className={SETTINGS_INPUT_CLASS}
        spellCheck={false}
      />
    </SettingsField>
    <SettingsField label="Texto do rodapé" htmlFor="spike-footer-text" optional hint="Aparece em todas as páginas, com até 200 caracteres.">
      <input
        id="spike-footer-text"
        value={settings.spikeFooterText ?? ''}
        maxLength={200}
        onChange={(e) => setSettings((prev) => ({ ...prev, spikeFooterText: e.target.value }))}
        placeholder="Ex: Este documento é propriedade da empresa."
        className={SETTINGS_INPUT_CLASS}
      />
    </SettingsField>
  </SettingsCard>
);
