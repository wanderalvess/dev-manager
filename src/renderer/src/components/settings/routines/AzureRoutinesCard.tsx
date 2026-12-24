import React from 'react';
import type { AppSettings } from '../../../../../shared/types';
import { AzureRoutineBranchesFields } from '../azure/AzureRoutineBranchesFields';
import { SETTINGS_INPUT_CLASS, SETTINGS_LINK_CLASS, SettingsAdvanced, SettingsCard, SettingsField } from '../SettingsCard';
import { SettingsPathField } from '../SettingsPathField';

interface AzureRoutinesCardProps {
  settings: AppSettings;
  setField: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  handleBrowseDirectory: (field: keyof AppSettings) => Promise<void>;
  onGoToAzure: () => void;
}

/** Rotinas instaladas a partir do Azure DevOps, a alternativa à CCW. O token é o mesmo de Git & Azure DevOps. */
export const AzureRoutinesCard: React.FC<AzureRoutinesCardProps> = ({ settings, setField, handleBrowseDirectory, onGoToAzure }) => (
  <SettingsCard
    id="field-azureRoutines"
    title="Rotinas pelo Azure DevOps"
    description={
      <>
        De onde a aba Azure das Rotinas lê releases e builds. Usa o token de{' '}
        <button type="button" onClick={onGoToAzure} className={SETTINGS_LINK_CLASS}>
          Git &amp; Azure DevOps
        </button>
        , com os escopos <code className="font-mono">Build (Read)</code> e <code className="font-mono">Release (Read)</code>.
      </>
    }
  >
    <div className="grid grid-cols-1 @2xl:grid-cols-4 gap-x-5 gap-y-4">
      <SettingsField label="Organização" htmlFor="azure-routines-org">
        <input
          id="azure-routines-org"
          value={settings.azureRoutinesOrg || ''}
          onChange={(e) => setField('azureRoutinesOrg', e.target.value)}
          className={SETTINGS_INPUT_CLASS}
          placeholder="totvstfs"
        />
      </SettingsField>
      <SettingsField label="Projeto" htmlFor="azure-routines-project">
        <input
          id="azure-routines-project"
          value={settings.azureRoutinesProject || ''}
          onChange={(e) => setField('azureRoutinesProject', e.target.value)}
          className={SETTINGS_INPUT_CLASS}
          placeholder="Linha-Winthor"
        />
      </SettingsField>
      <SettingsPathField
        inputId="azure-pdv-dir"
        label="Compilados do PDV (rotina 2030)"
        value={settings.pdvCompiladosPath}
        onChange={(value) => setField('pdvCompiladosPath', value)}
        onBrowse={() => void handleBrowseDirectory('pdvCompiladosPath')}
        placeholder="C:\Winvarejo\Compilados"
        className="@2xl:col-span-2"
      />
    </div>
    <SettingsAdvanced summary="Avançado: branches e ciclos mostrados na lista">
      <AzureRoutineBranchesFields settings={settings} setField={setField} />
    </SettingsAdvanced>
  </SettingsCard>
);
