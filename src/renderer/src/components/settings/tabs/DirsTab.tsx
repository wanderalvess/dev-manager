import React from 'react';
import { AppSettings, detectIdeInfo, EnvironmentProfile } from '../../../../../shared/types';
import { useDirsTabFields } from '../../../hooks/settings/useDirsTabFields';
import { DirsEnvironmentProfilesPanel } from '../dirs/DirsEnvironmentProfilesPanel';
import { SETTINGS_GRID_2, SETTINGS_TEXT_INPUT_CLASS, SettingsCard, SettingsField } from '../SettingsCard';
import { SettingsPathField } from '../SettingsPathField';

interface DirsTabProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  renderPathStatusBadge: (field: keyof AppSettings) => React.ReactNode;
  validateSinglePath: (field: keyof AppSettings, value: string) => Promise<void>;
  handleBrowseDirectory: (field: keyof AppSettings) => Promise<void>;
  handleBrowseFile: (field: keyof AppSettings) => Promise<void>;
  handleActivateEnvironmentProfile: (profile: EnvironmentProfile) => void;
  handleDeleteEnvironmentProfile: (id: string) => void;
  newEnvironmentProfileLabel: string;
  setNewEnvironmentProfileLabel: (label: string) => void;
  handleSaveCurrentAsEnvironmentProfile: () => void;
}

/** Repositórios, JDK e editor. Karaf, rotinas e testes automatizados têm seções próprias. */
export const DirsTab: React.FC<DirsTabProps> = ({
  settings,
  setSettings,
  renderPathStatusBadge,
  validateSinglePath,
  handleBrowseDirectory,
  handleBrowseFile,
  ...presets
}) => {
  const { setField, setPathField } = useDirsTabFields({ setSettings, validateSinglePath });

  return (
    <div className="space-y-4">
      <SettingsCard title="Pastas e programas">
        <div className={SETTINGS_GRID_2}>
          <SettingsPathField
            id="field-projectsPath"
            inputId="dirs-projects"
            tourId="dirs-projects-path"
            label="Pasta dos projetos"
            status={renderPathStatusBadge('projectsPath')}
            value={settings.projectsPath}
            onChange={(val) => setPathField('projectsPath', val)}
            onBrowse={() => void handleBrowseDirectory('projectsPath')}
            placeholder="Ex: C:\Projetos"
            hint="Os repositórios Git clonados aqui aparecem no Hub."
          />
          <SettingsPathField
            id="field-jdkPath"
            inputId="dirs-jdk"
            label="Java (JDK)"
            status={renderPathStatusBadge('jdkPath')}
            value={settings.jdkPath}
            onChange={(val) => setPathField('jdkPath', val)}
            onBrowse={() => void handleBrowseDirectory('jdkPath')}
            placeholder="Ex: C:\Program Files\Java\jdk-17"
            hint="Compila com o Maven e roda o Karaf. Em branco, vale o JAVA_HOME do Windows."
          />
          <SettingsPathField
            id="field-intellijPath"
            inputId="dirs-ide"
            label="Editor de código"
            status={renderPathStatusBadge('intellijPath')}
            value={settings.intellijPath}
            onChange={(val) => setPathField('intellijPath', val)}
            onBrowse={() => void handleBrowseFile('intellijPath')}
            placeholder="Ex: idea64.exe, Code.exe, Cursor.exe"
            hint="O programa que abre os projetos com um clique."
          />
          <SettingsField label="Nome do editor" htmlFor="dirs-ide-name-field-1" optional hint="Como ele aparece nos botões do Hub.">
            <input
              id="dirs-ide-name-field-1"
              value={settings.ideName || ''}
              onChange={(e) => setField('ideName', e.target.value)}
              className={SETTINGS_TEXT_INPUT_CLASS}
              placeholder={detectIdeInfo(settings.intellijPath).name}
            />
          </SettingsField>
        </div>
      </SettingsCard>

      {/* Ficam depois dos campos que eles guardam */}
      <DirsEnvironmentProfilesPanel settings={settings} {...presets} />
    </div>
  );
};
