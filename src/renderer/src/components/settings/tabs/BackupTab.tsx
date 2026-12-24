import React from 'react';
import type { AppSettings } from '../../../../../shared/types';
import { BACKUP_TOOLS, RESTORE_TOOLS, type BackupTool } from '../../../utils/backupTools';
import { SETTINGS_CARDS_3, SETTINGS_GRID_2, SettingsCard } from '../SettingsCard';
import { SettingsPathField } from '../SettingsPathField';
import { DatabaseConnectionsCard } from './DatabaseConnectionsCard';

interface BackupTabProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  handleBrowseFile: (field: keyof AppSettings) => Promise<void>;
  onNavigate?: (page: string) => void;
}

/** Programas de backup e restauração e o tnsnames.ora. As conexões são da tela Banco de Dados. */
export const BackupTab: React.FC<BackupTabProps> = ({ settings, setSettings, handleBrowseFile, onNavigate }) => {
  const setField = (field: keyof AppSettings, value: string) => setSettings((prev) => ({ ...prev, [field]: value }));
  const toolFields = (title: string, tools: BackupTool[]) => (
    <div className="min-w-0 space-y-4">
      <h4 className="border-b border-border pb-1.5 text-xs font-medium text-muted-foreground">{title}</h4>
      {tools.map((tool) => (
        <SettingsPathField
          key={tool.field}
          inputId={`backup-${tool.field}`}
          label={tool.label}
          value={settings[tool.field]}
          onChange={(value) => setField(tool.field, value)}
          onBrowse={() => void handleBrowseFile(tool.field)}
          placeholder={tool.placeholder}
        />
      ))}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className={SETTINGS_CARDS_3}>
        <DatabaseConnectionsCard settings={settings} onNavigate={onNavigate} />
        <SettingsCard id="field-oracleTnsnames" title="Rede Oracle" className="@4xl:col-span-2">
          <SettingsPathField
            inputId="backup-tnsnames"
            label="Arquivo tnsnames.ora"
            value={settings.oracleTnsnamesPath}
            onChange={(value) => setField('oracleTnsnamesPath', value)}
            onBrowse={() => void handleBrowseFile('oracleTnsnamesPath')}
            placeholder="Ex: C:\oracle\network\admin\tnsnames.ora"
            hint="Preenche host, porta e serviço das conexões Oracle. A pasta dele também vira o TNS_ADMIN do driver."
          />
        </SettingsCard>
      </div>

      <SettingsCard
        id="field-backup"
        title="Programas de backup e restauração"
        description="Em branco, o Hub usa o que estiver no PATH do Windows."
      >
        <div className={SETTINGS_GRID_2}>
          {toolFields('Para fazer backup', BACKUP_TOOLS)}
          {toolFields('Para restaurar', RESTORE_TOOLS)}
        </div>
      </SettingsCard>
    </div>
  );
};
