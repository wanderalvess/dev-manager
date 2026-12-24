import React from 'react';
import type { AppSettings } from '../../../../../shared/types';
import { useDirsTabFields } from '../../../hooks/settings/useDirsTabFields';
import { getAppPage } from '../../../utils/appPages';
import { RoutineExtensionsField, RoutineLaunchersFields } from '../dirs/DirsRoutineExtensionsFields';
import { DirsWinthorStartPanel } from '../dirs/DirsWinthorStartPanel';
import { DirsCcwPanel } from '../dirs/DirsCcwPanel';
import { AzureRoutinesCard } from '../routines/AzureRoutinesCard';
import { SETTINGS_GRID_2, SettingsCard } from '../SettingsCard';
import { SettingsPathField } from '../SettingsPathField';

interface RoutinesTabProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  renderPathStatusBadge: (field: keyof AppSettings) => React.ReactNode;
  validateSinglePath: (field: keyof AppSettings, value: string) => Promise<void>;
  handleBrowseDirectory: (field: keyof AppSettings) => Promise<void>;
  launcherRows: { ext: string; path: string }[];
  handleAddLauncherRow: () => void;
  handleUpdateLauncherRow: (index: number, field: 'ext' | 'path', value: string) => void;
  handleRemoveLauncherRow: (index: number) => void;
  handleBrowseLauncherPath: (index: number) => Promise<void>;
  showWtaPassword: boolean;
  setShowWtaPassword: (show: boolean) => void;
  onGoToAzure: () => void;
}

/** Tudo que alimenta a tela Rotinas: pasta dos binários, WinThor Start / WTA, Central de Controle (CCW) e Azure. */
export const RoutinesTab: React.FC<RoutinesTabProps> = ({
  settings,
  setSettings,
  renderPathStatusBadge,
  validateSinglePath,
  handleBrowseDirectory,
  launcherRows,
  handleAddLauncherRow,
  handleUpdateLauncherRow,
  handleRemoveLauncherRow,
  handleBrowseLauncherPath,
  showWtaPassword,
  setShowWtaPassword,
  onGoToAzure
}) => {
  const { setField, setPathField } = useDirsTabFields({ setSettings, validateSinglePath });

  return (
    <div className="space-y-4">
      <SettingsCard title="Pasta das rotinas" description={`A tela ${getAppPage('routines').label} lista os arquivos desta pasta com as extensões abaixo.`}>
        <div className={SETTINGS_GRID_2}>
          <SettingsPathField
            id="field-appPath"
            inputId="routines-app-path"
            label="Pasta dos executáveis"
            status={renderPathStatusBadge('appPath')}
            value={settings.appPath}
            placeholder="Ex: C:\app ou C:\ERP"
            onChange={(val) => setPathField('appPath', val)}
            onBrowse={() => void handleBrowseDirectory('appPath')}
          />
          <RoutineExtensionsField settings={settings} onExtensionsChange={(list) => setField('routineFileExtensions', list)} />
        </div>
        <RoutineLaunchersFields
          launcherRows={launcherRows}
          handleAddLauncherRow={handleAddLauncherRow}
          handleUpdateLauncherRow={handleUpdateLauncherRow}
          handleRemoveLauncherRow={handleRemoveLauncherRow}
          handleBrowseLauncherPath={handleBrowseLauncherPath}
        />
      </SettingsCard>

      <DirsWinthorStartPanel
        settings={settings}
        setSettings={setSettings}
        setField={setField}
        showWtaPassword={showWtaPassword}
        setShowWtaPassword={setShowWtaPassword}
      />

      <DirsCcwPanel settings={settings} setField={setField} />

      <AzureRoutinesCard settings={settings} setField={setField} handleBrowseDirectory={handleBrowseDirectory} onGoToAzure={onGoToAzure} />
    </div>
  );
};
