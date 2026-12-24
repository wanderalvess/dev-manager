import React from 'react';
import { AppSettings } from '../../../../../shared/types';
import { DEFAULT_WEB_PORT, resolveWebPortal, webPortForNewWtaUrl } from '../../../../../shared/webPortal';
import { normalizeWebPath, webPathToInput } from '../../../utils/portsTabUtils';
import { DEFAULT_WTA_URL } from '../../../utils/routinesPageUtils';
import { Switch } from '../../ui/Switch';
import { PortField } from '../PortField';
import {
  SETTINGS_BUTTON_CLASS,
  SETTINGS_GRID_2,
  SETTINGS_INPUT_CLASS,
  SETTINGS_TEXTAREA_CLASS,
  SettingsAdvanced,
  SettingsCard,
  SettingsField
} from '../SettingsCard';
import { SavedSecretBadge, SettingsSecretInput } from '../SettingsControls';

interface DirsWinthorStartPanelProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  setField: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  showWtaPassword: boolean;
  setShowWtaPassword: (show: boolean) => void;
}

/** Login automático ao abrir rotinas (WinThor Start) e acesso ao portal WTA; cookie e payload ficam em Avançado. */
export const DirsWinthorStartPanel: React.FC<DirsWinthorStartPanelProps> = ({
  settings,
  setSettings,
  setField,
  showWtaPassword,
  setShowWtaPassword
}) => {
  const enabled = settings.winthorStartEnabled ?? true;
  const hasAdvanced = Boolean(settings.wtaAuthToken || settings.hasWtaAuthToken || settings.winthorStartDefaultPayload || settings.webPath);
  const portal = resolveWebPortal(settings);
  // O portal abre no endereço do WTA: quem já seguia o endereço continua seguindo o novo
  const setWtaUrl = (wtaUrl: string) => setSettings((prev) => ({ ...prev, wtaUrl, webPort: webPortForNewWtaUrl(prev) }));
  return (
    <SettingsCard
      title="WinThor Start e WTA"
      description="Abre rotinas já autenticadas, sem o menu do WinThor aberto, e dá acesso ao portal WTA."
      actions={<Switch checked={enabled} onChange={(v) => setField('winthorStartEnabled', v)} label="Integração WinThor Start e WTA" />}
    >
      <div className={`grid grid-cols-1 @2xl:grid-cols-4 gap-x-5 gap-y-4 ${enabled ? '' : 'opacity-60'}`}>
        <SettingsField
          id="field-wtaUrl"
          label="Endereço do portal WTA"
          htmlFor="wta-url"
          hint="O Hub abre o portal e as rotinas web por aqui."
          className="@2xl:col-span-3"
        >
          <input
            id="wta-url"
            value={settings.wtaUrl || ''}
            onChange={(e) => setWtaUrl(e.target.value)}
            onBlur={() => !settings.wtaUrl?.trim() && setWtaUrl(DEFAULT_WTA_URL)}
            className={SETTINGS_INPUT_CLASS}
            placeholder={DEFAULT_WTA_URL}
          />
        </SettingsField>
        <PortField
          inputId="wta-start-port"
          label="Porta do Start"
          value={settings.winthorStartPort}
          defaultPort={9195}
          onChange={(port) => setField('winthorStartPort', port)}
        />
        <SettingsField id="field-wtaLogin" label="Usuário do WTA" htmlFor="wta-login" className="@2xl:col-span-2">
          <input
            id="wta-login"
            value={settings.wtaLogin || ''}
            onChange={(e) => setField('wtaLogin', e.target.value)}
            className={SETTINGS_INPUT_CLASS}
            placeholder="Ex: PCADMIN"
          />
        </SettingsField>
        <SettingsField
          id="field-wtaPassword"
          label="Senha do WTA"
          htmlFor="wta-password"
          badge={<SavedSecretBadge saved={settings.hasWtaPassword} />}
          className="@2xl:col-span-2"
        >
          <SettingsSecretInput
            id="wta-password"
            value={settings.wtaPassword}
            onChange={(value) => setField('wtaPassword', value)}
            saved={settings.hasWtaPassword}
            placeholder="Senha ou hash MD5"
            visible={showWtaPassword}
            onVisibleChange={setShowWtaPassword}
          />
        </SettingsField>
      </div>

      {portal.conflict && (
        <div className="flex flex-wrap items-center gap-3 border-l-2 border-warning pl-3">
          <p className="min-w-0 flex-1 basis-48 text-xs text-foreground">
            O Hub ainda abre o portal em <code className="font-mono">{portal.origin}</code>, a porta antiga.
          </p>
          <button type="button" onClick={() => setField('webPort', DEFAULT_WEB_PORT)} className={SETTINGS_BUTTON_CLASS}>
            Usar o endereço do WTA
          </button>
        </div>
      )}

      <SettingsAdvanced summary="Avançado: caminho do portal, cookie e payload" defaultOpen={hasAdvanced}>
        <div className={SETTINGS_GRID_2}>
          <SettingsField label="Caminho do portal" htmlFor="wta-web-path" optional hint="O que vem depois do endereço. Em branco, abre a raiz.">
            <input
              id="wta-web-path"
              value={webPathToInput(settings.webPath)}
              onChange={(e) => setField('webPath', normalizeWebPath(e.target.value))}
              className={SETTINGS_INPUT_CLASS}
              placeholder="Ex: web"
            />
          </SettingsField>
          <SettingsField
            id="field-wtaAuthToken"
            label={
              <>
                Cookie <code className="font-mono">suukie</code>
              </>
            }
            htmlFor="wta-cookie"
            optional
            badge={<SavedSecretBadge saved={settings.hasWtaAuthToken}>Salvo e protegido</SavedSecretBadge>}
            hint="Lê os parâmetros da sua sessão web. Com o WTA logado no navegador: F12, Application, Cookies, valor de suukie."
          >
            <input
              id="wta-cookie"
              value={settings.wtaAuthToken || ''}
              onChange={(e) => setField('wtaAuthToken', e.target.value)}
              className={SETTINGS_INPUT_CLASS}
              placeholder={settings.hasWtaAuthToken ? 'Deixe em branco para manter' : 'Só se o login automático falhar'}
            />
          </SettingsField>
        </div>
        <SettingsField
          label="Parâmetros fixos (JSON)"
          htmlFor="wta-payload"
          optional
          hint={
            <>
              Com <code className="font-mono">m, u, p, t, s</code>. Valem quando o WTA estiver fechado ou sem cookie ativo.
            </>
          }
        >
          <textarea
            id="wta-payload"
            rows={3}
            value={settings.winthorStartDefaultPayload || ''}
            onChange={(e) => setField('winthorStartDefaultPayload', e.target.value)}
            className={SETTINGS_TEXTAREA_CLASS}
            placeholder='{"m":"...","u":"...","p":"...","t":"...","s":"..."}'
          />
        </SettingsField>
      </SettingsAdvanced>
    </SettingsCard>
  );
};
