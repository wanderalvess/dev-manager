import React from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type { AppSettings } from '../../../../../shared/types';
import { useDirsTabFields } from '../../../hooks/settings/useDirsTabFields';
import { getAppPage } from '../../../utils/appPages';
import { IconButton } from '../../ui/IconButton';
import { KarafInstallCard } from '../karaf/KarafInstallCard';
import { KarafPathsPanel } from '../karaf/KarafPathsPanel';
import { PortField } from '../PortField';
import { SETTINGS_INPUT_CLASS, SettingsCard, SettingsField } from '../SettingsCard';
import { SettingsOwnerLink } from '../SettingsOwnerLink';
import { KarafWslSection } from './KarafWslSection';

interface KarafTabProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  showPassword: boolean;
  setShowPassword: (show: boolean) => void;
  renderPathStatusBadge: (field: keyof AppSettings) => React.ReactNode;
  validateSinglePath: (field: keyof AppSettings, value: string) => Promise<void>;
  handleBrowseDirectory: (field: keyof AppSettings) => Promise<void>;
  handleBrowseFile: (field: keyof AppSettings) => Promise<void>;
  onNavigate?: (page: string) => void;
}

/** Onde o Karaf roda, onde está instalado (só fora do container) e como o Hub entra nele. */
export const KarafTab: React.FC<KarafTabProps> = ({
  settings,
  setSettings,
  showPassword,
  setShowPassword,
  renderPathStatusBadge,
  validateSinglePath,
  handleBrowseDirectory,
  handleBrowseFile,
  onNavigate
}) => {
  const { setField } = useDirsTabFields({ setSettings, validateSinglePath });
  const inDocker = settings.karafEnvironment === 'docker';
  const apmLabel = getAppPage('apm').label;

  return (
    <div className="space-y-4">
      <KarafWslSection settings={settings} setSettings={setSettings} />

      {/* Karaf em container não tem pasta no Windows: nada para apontar nem para ler aqui */}
      {!inDocker && (
        <>
          <KarafPathsPanel
            settings={settings}
            setSettings={setSettings}
            renderPathStatusBadge={renderPathStatusBadge}
            validateSinglePath={validateSinglePath}
            handleBrowseDirectory={handleBrowseDirectory}
            handleBrowseFile={handleBrowseFile}
          />
          <KarafInstallCard settings={settings} setSettings={setSettings} />
        </>
      )}

      <SettingsCard title="Acesso ao console" description="Usado nos comandos OSGi, no deploy de bundles e nos diagnósticos.">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div id="field-karafUser">
            <SettingsField
              label="Usuário"
              htmlFor="karaf-user"
              hint={
                !inDocker && settings.karafPath ? (
                  <>
                    O mesmo de <code className="font-mono break-all">{settings.karafPath}\etc\users.properties</code>.
                  </>
                ) : undefined
              }
            >
              <input
                id="karaf-user"
                value={settings.karafUser || ''}
                onChange={(e) => setField('karafUser', e.target.value)}
                className={SETTINGS_INPUT_CLASS}
                placeholder="karaf"
              />
            </SettingsField>
          </div>
          <div id="field-karafPass">
            <SettingsField label="Senha" htmlFor="karaf-pass">
              <div className="flex items-center gap-2">
                <input
                  id="karaf-pass"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="off"
                  value={settings.karafPass || ''}
                  onChange={(e) => setField('karafPass', e.target.value)}
                  className={SETTINGS_INPUT_CLASS}
                  placeholder={settings.hasKarafPass ? 'Salva e protegida. Deixe em branco para manter.' : 'karaf'}
                />
                <IconButton
                  label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  icon={showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  onClick={() => setShowPassword(!showPassword)}
                />
              </div>
            </SettingsField>
          </div>
          <PortField
            inputId="karaf-ssh-port"
            label="Porta SSH"
            value={settings.karafSshPort}
            defaultPort={8101}
            onChange={(port) => setField('karafSshPort', port)}
          />
          <PortField
            inputId="karaf-debug-port"
            label="Porta de debug da JVM"
            value={settings.karafDebugPort}
            defaultPort={5005}
            onChange={(port) => setField('karafDebugPort', port)}
            hint="Onde a IDE conecta o debug remoto."
          />
        </div>
      </SettingsCard>

      <SettingsCard title="Telemetria">
        <SettingsOwnerLink
          id="field-apmInstrumentation"
          label="Agente OpenTelemetry ao iniciar o Karaf"
          value={settings.apmInstrumentationEnabled ? 'Ligado' : 'Desligado'}
          actionLabel={`Abrir ${apmLabel}`}
          onAction={() => onNavigate?.('apm')}
        />
      </SettingsCard>
    </div>
  );
};
