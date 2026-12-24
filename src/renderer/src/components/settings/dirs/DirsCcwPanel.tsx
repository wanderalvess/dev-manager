import React from 'react';
import { DEFAULT_CCW_WINTHOR_VERSION } from '../../../../../shared/ccwRoutineCommon';
import { AppSettings } from '../../../../../shared/types';
import { getAppPage } from '../../../utils/appPages';
import { SETTINGS_INPUT_CLASS, SettingsAdvanced, SettingsCard, SettingsField } from '../SettingsCard';
import { SavedSecretBadge, SettingsSecretInput } from '../SettingsControls';

interface DirsCcwPanelProps {
  settings: AppSettings;
  setField: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
}

const DEFAULT_CCW_URL = 'https://centraldecontrole.pcinformatica.com.br';

/** Central de Controle WinThor: de onde a tela Rotinas baixa e atualiza executáveis. */
export const DirsCcwPanel: React.FC<DirsCcwPanelProps> = ({ settings, setField }) => (
  <SettingsCard
    id="field-ccw"
    title="Central de Controle WinThor (CCW)"
    description={`De onde a tela ${getAppPage('routines').label} baixa e atualiza executáveis.`}
  >
    <div className="grid grid-cols-1 @2xl:grid-cols-4 gap-x-5 gap-y-4">
      <SettingsField label="Endereço" htmlFor="ccw-url" className="@2xl:col-span-3">
        <input
          id="ccw-url"
          value={settings.ccwBaseUrl || ''}
          onChange={(e) => setField('ccwBaseUrl', e.target.value)}
          onBlur={() => !settings.ccwBaseUrl?.trim() && setField('ccwBaseUrl', DEFAULT_CCW_URL)}
          className={SETTINGS_INPUT_CLASS}
          placeholder={DEFAULT_CCW_URL}
        />
      </SettingsField>
      <SettingsField label="Versão do WinThor" htmlFor="ccw-version">
        <input
          id="ccw-version"
          value={settings.ccwWinthorVersion || ''}
          onChange={(e) => setField('ccwWinthorVersion', e.target.value)}
          onBlur={() => !settings.ccwWinthorVersion?.trim() && setField('ccwWinthorVersion', DEFAULT_CCW_WINTHOR_VERSION)}
          className={SETTINGS_INPUT_CLASS}
          placeholder={DEFAULT_CCW_WINTHOR_VERSION}
        />
      </SettingsField>
    </div>
    <SettingsAdvanced summary="Avançado: cookie da CCW" defaultOpen={Boolean(settings.ccwAuthCookie || settings.hasCcwAuthCookie)}>
      <SettingsField
        label={
          <>
            Cookie <code className="font-mono">auth_token</code>
          </>
        }
        htmlFor="ccw-cookie"
        optional
        badge={<SavedSecretBadge saved={settings.hasCcwAuthCookie}>Salvo e protegido</SavedSecretBadge>}
        hint="Só serve para carregar a árvore completa de módulos e rotinas. Baixar pelo número da rotina não exige login."
        className="max-w-2xl"
      >
        <SettingsSecretInput
          id="ccw-cookie"
          value={settings.ccwAuthCookie}
          onChange={(value) => setField('ccwAuthCookie', value)}
          saved={settings.hasCcwAuthCookie}
          placeholder="Cole o cookie da sessão web"
        />
      </SettingsField>
    </SettingsAdvanced>
  </SettingsCard>
);
