import React from 'react';
import type { AppSettings } from '../../../../../shared/types';
import { SETTINGS_INPUT_CLASS, SettingsField } from '../SettingsCard';

interface AzureRoutineBranchesFieldsProps {
  settings: AppSettings;
  setField: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
}

/** Quais branches a aba Azure das Rotinas mostra: master, o suporte atual e, no período, a release. */
export const AzureRoutineBranchesFields: React.FC<AzureRoutineBranchesFieldsProps> = ({ settings, setField }) => (
  <>
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <SettingsField label="Branch de suporte atual" htmlFor="azure-support-branch" hint="Vazio mostra qualquer support/*.">
        <input
          id="azure-support-branch"
          value={settings.azureSupportBranch || ''}
          onChange={(e) => setField('azureSupportBranch', e.target.value)}
          className={SETTINGS_INPUT_CLASS}
          placeholder="Ex: support/38.0"
        />
      </SettingsField>
      <SettingsField label="Branch de release atual" htmlFor="azure-release-branch" hint="Vazio mostra qualquer release/*.">
        <input
          id="azure-release-branch"
          value={settings.azureReleaseBranch || ''}
          onChange={(e) => setField('azureReleaseBranch', e.target.value)}
          className={SETTINGS_INPUT_CLASS}
          placeholder="Ex: release/39.0"
        />
      </SettingsField>
      <SettingsField label="Release: início" htmlFor="azure-release-start">
        <input
          id="azure-release-start"
          type="date"
          value={settings.azureReleaseStart || ''}
          onChange={(e) => setField('azureReleaseStart', e.target.value)}
          className={SETTINGS_INPUT_CLASS}
        />
      </SettingsField>
      <SettingsField label="Release: fim" htmlFor="azure-release-end">
        <input
          id="azure-release-end"
          type="date"
          value={settings.azureReleaseEnd || ''}
          onChange={(e) => setField('azureReleaseEnd', e.target.value)}
          className={SETTINGS_INPUT_CLASS}
        />
      </SettingsField>
      <SettingsField label="Ciclo da master" htmlFor="azure-master-cycle">
        <input
          id="azure-master-cycle"
          inputMode="numeric"
          value={settings.azureMasterCycle || ''}
          onChange={(e) => setField('azureMasterCycle', e.target.value)}
          className={SETTINGS_INPUT_CLASS}
          placeholder="Ex: 39"
        />
      </SettingsField>
      <SettingsField label="Ciclo da develop" htmlFor="azure-develop-cycle">
        <input
          id="azure-develop-cycle"
          inputMode="numeric"
          value={settings.azureDevelopCycle || ''}
          onChange={(e) => setField('azureDevelopCycle', e.target.value)}
          className={SETTINGS_INPUT_CLASS}
          placeholder="Ex: 40"
        />
      </SettingsField>
    </div>
    <p className="text-xs text-muted-foreground leading-relaxed">
      O filtro Release só aparece entre as duas datas; sem nenhuma, fica escondido. O ciclo é o primeiro número da versão e serve à busca
      pela issue pai.
    </p>
  </>
);
