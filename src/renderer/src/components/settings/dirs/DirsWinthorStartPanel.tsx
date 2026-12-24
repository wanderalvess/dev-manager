import React from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { AppSettings } from '../../../../../shared/types';
import { DEFAULT_WEB_PORT, resolveWebPortal, webPortForNewWtaUrl } from '../../../../../shared/webPortal';
import { normalizeWebPath, webPathToInput } from '../../../utils/portsTabUtils';
import { DEFAULT_WTA_URL } from '../../../utils/routinesPageUtils';
import { Switch } from '../../ui/Switch';
import { PortField } from '../PortField';
import { SETTINGS_BUTTON_CLASS, SETTINGS_INPUT_CLASS, SettingsAdvanced, SettingsCard, SettingsField } from '../SettingsCard';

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
      title="WinThor Start & WTA"
      description="Abre rotinas já autenticadas pelo serviço local do WinThor Start, sem o menu aberto, e dá acesso ao portal WTA."
      actions={<Switch checked={enabled} onChange={(v) => setField('winthorStartEnabled', v)} label="Integração WinThor Start e WTA" />}
    >
      <div className={`grid grid-cols-1 sm:grid-cols-2 gap-4 ${enabled ? '' : 'opacity-60'}`}>
        <div id="field-wtaUrl">
          <SettingsField label="Endereço do portal WTA" htmlFor="wta-url" hint="O Hub abre o portal e as rotinas web por aqui.">
            <input
              id="wta-url"
              value={settings.wtaUrl || ''}
              onChange={(e) => setWtaUrl(e.target.value)}
              onBlur={() => !settings.wtaUrl?.trim() && setWtaUrl(DEFAULT_WTA_URL)}
              className={SETTINGS_INPUT_CLASS}
              placeholder={DEFAULT_WTA_URL}
            />
          </SettingsField>
          {portal.conflict && (
            <div className="mt-2 rounded-lg border border-warning/40 bg-warning/5 p-3 flex flex-wrap items-center gap-3 text-xs text-foreground">
              <span className="flex-1 min-w-48">
                O Hub ainda abre o portal em <code className="font-mono">{portal.origin}</code>, a porta antiga.
              </span>
              <button type="button" onClick={() => setField('webPort', DEFAULT_WEB_PORT)} className={SETTINGS_BUTTON_CLASS}>
                Usar o endereço do WTA
              </button>
            </div>
          )}
        </div>
        <PortField
          inputId="wta-start-port"
          label="Porta do WinThor Start"
          value={settings.winthorStartPort}
          defaultPort={9195}
          onChange={(port) => setField('winthorStartPort', port)}
        />
        <div id="field-wtaLogin">
          <SettingsField label="Usuário do WTA" htmlFor="wta-login">
            <input
              id="wta-login"
              value={settings.wtaLogin || ''}
              onChange={(e) => setField('wtaLogin', e.target.value)}
              className={SETTINGS_INPUT_CLASS}
              placeholder="Ex: PCADMIN"
            />
          </SettingsField>
        </div>
        <div id="field-wtaPassword">
          <SettingsField label="Senha ou hash" htmlFor="wta-password">
            <div className="flex gap-2">
              <input
                id="wta-password"
                type={showWtaPassword ? 'text' : 'password'}
                value={settings.wtaPassword || ''}
                onChange={(e) => setField('wtaPassword', e.target.value)}
                className={SETTINGS_INPUT_CLASS}
                placeholder={settings.hasWtaPassword ? 'Salva e protegida. Deixe em branco para manter.' : 'Senha ou hash MD5 do WTA'}
              />
              <button
                type="button"
                onClick={() => setShowWtaPassword(!showWtaPassword)}
                aria-label={showWtaPassword ? 'Ocultar senha' : 'Mostrar senha'}
                title={showWtaPassword ? 'Ocultar senha' : 'Mostrar senha'}
                className="h-9 w-9 shrink-0 rounded-lg border border-border bg-card hover:bg-muted flex items-center justify-center text-muted-foreground cursor-pointer"
              >
                {showWtaPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </SettingsField>
        </div>
      </div>

      <SettingsAdvanced summary="Avançado: caminho do portal, cookie e payload" defaultOpen={hasAdvanced}>
        <SettingsField
          label="Caminho do portal"
          htmlFor="wta-web-path"
          optional
          hint="O que vem depois do endereço ao abrir o portal. Vazio abre a raiz."
        >
          <input
            id="wta-web-path"
            value={webPathToInput(settings.webPath)}
            onChange={(e) => setField('webPath', normalizeWebPath(e.target.value))}
            className={SETTINGS_INPUT_CLASS}
            placeholder="Ex: web"
          />
        </SettingsField>
        <div id="field-wtaAuthToken">
          <SettingsField
            label={
              <>
                Cookie de autenticação (<code>suukie</code>)
              </>
            }
            htmlFor="wta-cookie"
            optional
            hint="Para ler os parâmetros direto da sua sessão web. No navegador, com o WTA logado: F12 › Application › Cookies › copie o valor de suukie."
          >
            <input
              id="wta-cookie"
              value={settings.wtaAuthToken || ''}
              onChange={(e) => setField('wtaAuthToken', e.target.value)}
              className={SETTINGS_INPUT_CLASS}
              placeholder={settings.hasWtaAuthToken ? 'Salvo e protegido' : 'Só se o login automático falhar'}
            />
          </SettingsField>
        </div>
        <SettingsField
          label={
            <>
              Payload de fallback (JSON com <code>m, u, p, t, s</code>)
            </>
          }
          htmlFor="wta-payload"
          optional
          hint="Usado como parâmetros fixos quando o WTA estiver fechado ou sem cookie ativo."
        >
          <textarea
            id="wta-payload"
            rows={3}
            value={settings.winthorStartDefaultPayload || ''}
            onChange={(e) => setField('winthorStartDefaultPayload', e.target.value)}
            className={`${SETTINGS_INPUT_CLASS} h-auto py-2 resize-y`}
            placeholder='{"m":"...","u":"...","p":"...","t":"...","s":"..."}'
          />
        </SettingsField>
      </SettingsAdvanced>
    </SettingsCard>
  );
};
