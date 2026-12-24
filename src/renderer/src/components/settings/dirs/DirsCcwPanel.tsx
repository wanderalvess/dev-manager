import React from 'react';
import { DEFAULT_CCW_WINTHOR_VERSION } from '../../../../../shared/ccwRoutineCommon';
import { AppSettings } from '../../../../../shared/types';
import { SETTINGS_INPUT_CLASS, SettingsAdvanced, SettingsCard, SettingsField } from '../SettingsCard';

interface DirsCcwPanelProps {
  settings: AppSettings;
  setField: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
}

const DEFAULT_CCW_URL = 'https://centraldecontrole.pcinformatica.com.br';

/** Central de Controle WinThor: de onde o Catálogo de Rotinas baixa e atualiza executáveis. */
export const DirsCcwPanel: React.FC<DirsCcwPanelProps> = ({ settings, setField }) => (
  <SettingsCard id="field-ccw" title="Central de Controle WinThor (CCW)" description="De onde o Catálogo de Rotinas baixa e atualiza executáveis.">
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <SettingsField label="Endereço da CCW" htmlFor="ccw-url">
        <input
          id="ccw-url"
          value={settings.ccwBaseUrl || ''}
          onChange={(e) => setField('ccwBaseUrl', e.target.value)}
          onBlur={() => !settings.ccwBaseUrl?.trim() && setField('ccwBaseUrl', DEFAULT_CCW_URL)}
          className={SETTINGS_INPUT_CLASS}
          placeholder={DEFAULT_CCW_URL}
        />
      </SettingsField>
      <SettingsField label="Versão padrão do WinThor" htmlFor="ccw-version">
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
            Cookie de autenticação (<code>auth_token</code> ou similar)
          </>
        }
        htmlFor="ccw-cookie"
        optional
        hint="Baixar pelo número da rotina não exige login. O cookie só serve para carregar a árvore completa de módulos e rotinas."
      >
        <input
          id="ccw-cookie"
          type="password"
          autoComplete="off"
          value={settings.ccwAuthCookie || ''}
          onChange={(e) => setField('ccwAuthCookie', e.target.value)}
          className={SETTINGS_INPUT_CLASS}
          placeholder={settings.hasCcwAuthCookie ? 'Salvo e protegido. Deixe em branco para manter.' : 'Cole o cookie da sessão web'}
        />
      </SettingsField>
    </SettingsAdvanced>
  </SettingsCard>
);
