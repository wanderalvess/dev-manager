import React from 'react';
import { AppSettings } from '../../../../../shared/types';
import { SettingsCard, SettingsField } from '../SettingsCard';
import { SavedSecretBadge, SettingsSecretInput } from '../SettingsControls';

interface AzureTokenCardProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
}

const SCOPES: { scope: string; use: string }[] = [
  { scope: 'Work Items (Read)', use: 'tarefas no Hub Git' },
  { scope: 'Build (Read)', use: 'artefatos de pipeline e rotinas' },
  { scope: 'Release (Read)', use: 'releases das rotinas' }
];

/** Token (PAT) do Azure DevOps, num cartão só dele: é usado pelo Hub Git, pelos artefatos e pelas rotinas. */
export const AzureTokenCard: React.FC<AzureTokenCardProps> = ({ settings, setSettings }) => (
  <SettingsCard id="field-azure-token" title="Token de acesso ao Azure DevOps" description="Um só token para o Hub Git, os artefatos e o download de rotinas.">
    <SettingsField
      label="Personal Access Token"
      htmlFor="azure-tab-3"
      badge={<SavedSecretBadge saved={Boolean(settings.hasAzureDevOpsToken) && !settings.azureDevOpsToken}>Salvo e protegido</SavedSecretBadge>}
      hint="No Azure DevOps: User settings, Personal access tokens. Marque estes escopos:"
    >
      <SettingsSecretInput
        id="azure-tab-3"
        value={settings.azureDevOpsToken}
        onChange={(azureDevOpsToken) => setSettings((prev) => ({ ...prev, azureDevOpsToken }))}
        saved={settings.hasAzureDevOpsToken}
        placeholder="Cole o token"
      />
    </SettingsField>
    <ul className="space-y-1 text-xs text-muted-foreground">
      {SCOPES.map(({ scope, use }) => (
        <li key={scope}>
          <code className="font-mono text-foreground">{scope}</code>: {use}
        </li>
      ))}
    </ul>
  </SettingsCard>
);
