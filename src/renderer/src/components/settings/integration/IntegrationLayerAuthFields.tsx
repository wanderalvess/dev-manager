import React from 'react';
import type {
  IntegrationLayerAuth,
  IntegrationLayerAuthType,
  IntegrationLayerId
} from '../../../../../shared/integrationTypes';
import { SETTINGS_GRID_3, SETTINGS_INPUT_CLASS, SETTINGS_SELECT_CLASS, SettingsField } from '../SettingsCard';
import { SavedSecretBadge, SettingsSecretInput } from '../SettingsControls';
import { SETTINGS_SECTIONS } from '../settingsSections';
import { authOptionsFor, defaultAuthType } from './authOptions';

interface IntegrationLayerAuthFieldsProps {
  idPrefix: string;
  layer: IntegrationLayerId;
  auth: IntegrationLayerAuth | undefined;
  onChange: (patch: Partial<IntegrationLayerAuth>) => void;
  /** Usuário do login do WinThor salvo nas Configurações, quando a camada o reaproveita. */
  hubLogin?: string;
}

/** Segredo da camada: o valor salvo nunca volta para a tela, só o sinal de que existe. */
const SecretField: React.FC<{ id: string; label: string; value?: string; saved?: boolean; onChange: (value: string) => void }> = ({
  id,
  label,
  value,
  saved,
  onChange
}) => (
  <SettingsField label={label} htmlFor={id} badge={<SavedSecretBadge saved={saved && !value}>Salvo e protegido</SavedSecretBadge>}>
    <SettingsSecretInput id={id} value={value} saved={saved} onChange={onChange} />
  </SettingsField>
);

export const IntegrationLayerAuthFields: React.FC<IntegrationLayerAuthFieldsProps> = ({ idPrefix, layer, auth, onChange, hubLogin }) => {
  const type = auth?.type ?? defaultAuthType(layer);
  const usesUser = type === 'basic' || type === 'winthor' || type === 'rac-password';
  const hubHint =
    type !== 'hub-winthor'
      ? undefined
      : hubLogin
        ? `Usa o login "${hubLogin}", salvo em ${SETTINGS_SECTIONS.routines.label}.`
        : `Sem login do WinThor em ${SETTINGS_SECTIONS.routines.label}, o pré-voo não testa o login.`;
  return (
    <div className={SETTINGS_GRID_3}>
      <SettingsField label="Autenticação" htmlFor={`${idPrefix}-auth-type`} hint={hubHint}>
        <select
          id={`${idPrefix}-auth-type`}
          value={type}
          onChange={(e) => onChange({ type: e.target.value as IntegrationLayerAuthType })}
          className={SETTINGS_SELECT_CLASS}
        >
          {authOptionsFor(layer).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </SettingsField>
      {usesUser && (
        <>
          <SettingsField label="Usuário" htmlFor={`${idPrefix}-auth-user`}>
            <input
              id={`${idPrefix}-auth-user`}
              value={auth?.user || ''}
              onChange={(e) => onChange({ user: e.target.value })}
              className={SETTINGS_INPUT_CLASS}
              autoComplete="off"
            />
          </SettingsField>
          <SecretField
            id={`${idPrefix}-auth-password`}
            label="Senha"
            value={auth?.password}
            saved={auth?.hasPassword}
            onChange={(password) => onChange({ password })}
          />
        </>
      )}
      {type === 'rac-password' && (
        <>
          <SettingsField label="client_id" htmlFor={`${idPrefix}-auth-clientId`}>
            <input
              id={`${idPrefix}-auth-clientId`}
              value={auth?.clientId || ''}
              onChange={(e) => onChange({ clientId: e.target.value })}
              className={SETTINGS_INPUT_CLASS}
              autoComplete="off"
            />
          </SettingsField>
          <SecretField
            id={`${idPrefix}-auth-clientSecret`}
            label="client_secret"
            value={auth?.clientSecret}
            saved={auth?.hasClientSecret}
            onChange={(clientSecret) => onChange({ clientSecret })}
          />
        </>
      )}
      {type === 'bearer' && (
        <SecretField id={`${idPrefix}-auth-token`} label="Token" value={auth?.token} saved={auth?.hasToken} onChange={(token) => onChange({ token })} />
      )}
    </div>
  );
};
