import React from 'react';
import { ExternalLink } from 'lucide-react';
import { jiraTokenPageUrl } from '../../../../../shared/zephyrAccess';
import type { SharedCredential } from '../../../../../shared/types';
import { SETTINGS_BUTTON_CLASS, SETTINGS_INPUT_CLASS, SettingsCard, SettingsField } from '../SettingsCard';
import { SettingsSecretInput, SettingsStatus } from '../SettingsControls';

interface SharedCredentialCardProps {
  id: string;
  title: string;
  hint: string;
  urlPlaceholder: string;
  tokenHelp: React.ReactNode;
  /** Mostra o atalho para a página do Jira (Server/Data Center) em que se cria o token. */
  jiraTokenLink?: boolean;
  /** O serviço funciona sem token próprio (ex.: usa o do Jira). */
  optionalToken?: boolean;
  value: SharedCredential | undefined;
  onChange: (next: SharedCredential) => void;
}

/** Cartão de um serviço com endereço, e-mail (nuvem) e token. Token em branco mantém o já salvo. */
export const SharedCredentialCard: React.FC<SharedCredentialCardProps> = ({ id, title, hint, urlPlaceholder, tokenHelp, jiraTokenLink, optionalToken, value, onChange }) => {
  const cred: SharedCredential = value ?? { baseUrl: '', token: '' };
  const patch = (p: Partial<SharedCredential>) => onChange({ ...cred, ...p });
  const tokenPage = jiraTokenLink ? jiraTokenPageUrl(cred.baseUrl) : null;
  const saved = Boolean(cred.hasToken) && !cred.token;
  const missing = !cred.hasToken && !cred.token && !optionalToken && cred.baseUrl.trim() !== '';
  return (
    <SettingsCard id={id} title={title} description={hint}>
      <SettingsField label="Endereço" htmlFor={`${id}-url`}>
        <input id={`${id}-url`} value={cred.baseUrl} onChange={(e) => patch({ baseUrl: e.target.value })} className={SETTINGS_INPUT_CLASS} placeholder={urlPlaceholder} />
      </SettingsField>
      <SettingsField label="E-mail, só na nuvem" htmlFor={`${id}-email`}>
        <input id={`${id}-email`} value={cred.email ?? ''} onChange={(e) => patch({ email: e.target.value })} className={SETTINGS_INPUT_CLASS} placeholder="voce@empresa.com.br" />
      </SettingsField>
      <SettingsField
        label="Token"
        htmlFor={`${id}-token`}
        badge={
          saved ? <SettingsStatus tone="success">Salvo e protegido</SettingsStatus> : missing ? <SettingsStatus tone="warning">Falta o token</SettingsStatus> : null
        }
        hint={
          <>
            {tokenHelp}
            {cred.hasToken && <span className="mt-1 block">Se trocar o servidor do endereço, cole o token de novo: por segurança, o atual é apagado ao salvar.</span>}
          </>
        }
      >
        <SettingsSecretInput id={`${id}-token`} value={cred.token} onChange={(token) => patch({ token })} saved={cred.hasToken} placeholder="Cole o token" />
      </SettingsField>
      {tokenPage && (
        <button type="button" onClick={() => void window.electronAPI.openExternal(tokenPage)} className={SETTINGS_BUTTON_CLASS}>
          Criar token no Jira <ExternalLink className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
        </button>
      )}
    </SettingsCard>
  );
};
