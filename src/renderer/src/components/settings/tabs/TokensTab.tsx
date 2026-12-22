import React from 'react';
import type { AppSettings, IntegrationCredentialKey, SharedCredential } from '../../../../../shared/types';
import { SharedCredentialCard } from '../tokens/SharedCredentialCard';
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
      <SharedCredentialCard
        id="field-tokens-jira"
        title="Jira"
        hint="Usado pela tela de início, Evidências (anexar ao Jira), tarefas do Git e indexação de Docs."
        urlPlaceholder="https://empresa.atlassian.net ou https://jira.empresa.com"
        tokenHelp="Cloud: API token. Server/Data Center: Personal Access Token (seu perfil › Personal Access Tokens). Serve também para o Zephyr."
        jiraTokenLink
        value={creds?.jira}
        onChange={update('jira')}
      />
      <SharedCredentialCard
        id="field-tokens-confluence"
        title="Confluence"
        hint="Usado pela indexação de Docs. Fontes de Docs sem token próprio herdam este."
        urlPlaceholder="https://empresa.atlassian.net ou https://confluence.empresa.com"
        tokenHelp="Cloud: API token com e-mail. Server/Data Center: Personal Access Token."
        value={creds?.confluence}
        onChange={update('confluence')}
      />
      <SharedCredentialCard
        id="field-tokens-zephyr"
        title="Zephyr"
        hint="Usado em Testar pela issue, Evidências e Qualidade. No Jira da empresa, basta o endereço do Jira: o Hub completa com /rest/atm/1.0."
        urlPlaceholder="https://jira.empresa.com/rest/atm/1.0 ou https://api.zephyrscale.smartbear.com/v2"
        tokenHelp={
          <>
            <strong className="text-foreground">No Jira da empresa é o mesmo token do Jira</strong> (seu perfil › Personal Access Tokens). Se ficar em branco ou for
            recusado, o Hub usa o do Jira cadastrado acima, desde que seja o mesmo servidor. Zephyr na nuvem: use o token de API do Zephyr.
          </>
        }
        jiraTokenLink
        optionalToken={!!creds?.jira?.hasToken || !!creds?.jira?.token}
        value={creds?.zephyr}
        onChange={update('zephyr')}
      />
      <div className="cockpit-panel rounded-xl p-4 border border-border text-xs text-muted-foreground flex items-center justify-between gap-3">
        <span>O token do Azure DevOps e a configuração do projeto Cypress continuam em suas seções.</span>
        <button type="button" onClick={onGoToAzure} className="text-primary font-semibold hover:underline">Abrir Git & Azure DevOps</button>
      </div>
      <McpServersCard />
    </div>
  );
};
