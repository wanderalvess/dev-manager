import React from 'react';
import type { AppSettings, IntegrationCredentialKey, SharedCredential } from '../../../../../shared/types';
import { SETTINGS_CARDS_3, SETTINGS_LINK_CLASS } from '../SettingsCard';
import { SharedCredentialCard } from '../tokens/SharedCredentialCard';
import { AssistantConnectCard } from '../tokens/AssistantConnectCard';
import { McpServersCard } from '../tokens/McpServersCard';

interface TokensTabProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  onGoToAzure: () => void;
}

/** Cadastro único dos tokens: Docs, Evidências, Início, Git e Qualidade leem daqui. */
export const TokensTab: React.FC<TokensTabProps> = ({ settings, setSettings, onGoToAzure }) => {
  const update = (key: IntegrationCredentialKey) => (next: SharedCredential) =>
    setSettings((prev) => ({ ...prev, integrationCredentials: { ...prev.integrationCredentials, [key]: next } }));
  const creds = settings.integrationCredentials;
  return (
    <div className="space-y-4" id="field-tokens">
      <div className={SETTINGS_CARDS_3}>
        <SharedCredentialCard
          id="field-tokens-jira"
          title="Jira"
          hint="Tela de início, anexos das Evidências, tarefas do Git e busca de Docs."
          urlPlaceholder="https://jira.empresa.com"
          tokenHelp="Na nuvem, um API token. No Jira da empresa, um Personal Access Token do seu perfil. Serve também para o Zephyr."
          jiraTokenLink
          value={creds?.jira}
          onChange={update('jira')}
        />
        <SharedCredentialCard
          id="field-tokens-confluence"
          title="Confluence"
          hint="Busca de Docs. Fontes de Docs sem token próprio usam este."
          urlPlaceholder="https://confluence.empresa.com"
          tokenHelp="Na nuvem, um API token com e-mail. No Confluence da empresa, um Personal Access Token."
          value={creds?.confluence}
          onChange={update('confluence')}
        />
        <SharedCredentialCard
          id="field-tokens-zephyr"
          title="Zephyr"
          hint="Testar pela issue, Evidências e Qualidade. No Jira da empresa, basta o endereço do Jira."
          urlPlaceholder="https://jira.empresa.com"
          tokenHelp="No Jira da empresa é o mesmo token do Jira: em branco ou recusado, o Hub usa o dele, se for o mesmo servidor. Na nuvem, o token de API do Zephyr."
          jiraTokenLink
          optionalToken={!!creds?.jira?.hasToken || !!creds?.jira?.token}
          value={creds?.zephyr}
          onChange={update('zephyr')}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        O token do Azure DevOps fica em{' '}
        <button type="button" onClick={onGoToAzure} className={SETTINGS_LINK_CLASS}>
          Git &amp; Azure DevOps
        </button>
        .
      </p>
      <AssistantConnectCard />
      <McpServersCard />
    </div>
  );
};
