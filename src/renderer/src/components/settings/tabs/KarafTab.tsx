import React from 'react';
import type { AppSettings } from '../../../../../shared/types';
import { useDirsTabFields } from '../../../hooks/settings/useDirsTabFields';
import { getAppPage } from '../../../utils/appPages';
import { KarafInstallCard } from '../karaf/KarafInstallCard';
import { KarafPathsPanel } from '../karaf/KarafPathsPanel';
import { PortField } from '../PortField';
import { SETTINGS_CARDS_3, SETTINGS_GRID_2, SETTINGS_INPUT_CLASS, SettingsCard, SettingsField } from '../SettingsCard';
import { SavedSecretBadge, SettingsSecretInput } from '../SettingsControls';
import { SettingsOwnerLink } from '../SettingsOwnerLink';
import { KarafWslSection } from './KarafWslSection';

interface KarafTabProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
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
  renderPathStatusBadge,
  validateSinglePath,
  handleBrowseDirectory,
  handleBrowseFile,
  onNavigate
}) => {
  const { setField } = useDirsTabFields({ setSettings, validateSinglePath });
  const inDocker = settings.karafEnvironment === 'docker';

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

      <div className={SETTINGS_CARDS_3}>
        <SettingsCard
          title="Acesso ao console"
          description="Usado nos comandos OSGi, na publicação de bundles e nos diagnósticos."
          className="@4xl:col-span-2"
        >
          <div className={SETTINGS_GRID_2}>
            <SettingsField
              id="field-karafUser"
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
            <SettingsField id="field-karafPass" label="Senha" htmlFor="karaf-pass" badge={<SavedSecretBadge saved={settings.hasKarafPass} />}>
              <SettingsSecretInput
                id="karaf-pass"
                value={settings.karafPass}
                onChange={(karafPass) => setField('karafPass', karafPass)}
                saved={settings.hasKarafPass}
                placeholder="karaf"
              />
            </SettingsField>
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
              hint="Onde o editor conecta o debug remoto."
            />
          </div>
        </SettingsCard>

        <SettingsCard title="Telemetria" description="O agente OpenTelemetry que sobe junto com o Karaf.">
          <SettingsOwnerLink
            id="field-apmInstrumentation"
            label="Agente ao iniciar"
            value={settings.apmInstrumentationEnabled ? 'Ligado' : 'Desligado'}
            actionLabel={`Abrir ${getAppPage('apm').label}`}
            onAction={() => onNavigate?.('apm')}
          />
        </SettingsCard>
      </div>
    </div>
  );
};
