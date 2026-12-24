import React from 'react';
import type { AppSettings } from '../../../../../shared/types';
import { BACKUP_TOOLS, RESTORE_TOOLS, type BackupTool } from '../../../utils/backupTools';
import { SettingsCard } from '../SettingsCard';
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
  const toolFields = (tools: BackupTool[]) => (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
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
      <DatabaseConnectionsCard settings={settings} onNavigate={onNavigate} />

      <SettingsCard
        id="field-backup"
        title="Programas de backup e restauração"
        description="Em branco, o Hub usa o que estiver no PATH do Windows."
      >
        <h4 className="text-xs font-semibold text-muted-foreground">Para fazer backup</h4>
        {toolFields(BACKUP_TOOLS)}
        <h4 className="text-xs font-semibold text-muted-foreground pt-1">Para restaurar</h4>
        {toolFields(RESTORE_TOOLS)}
      </SettingsCard>

      <SettingsCard id="field-oracleTnsnames" title="Rede Oracle">
        <SettingsPathField
          inputId="backup-tnsnames"
          label="Arquivo tnsnames.ora"
          value={settings.oracleTnsnamesPath}
          onChange={(value) => setField('oracleTnsnamesPath', value)}
          onBrowse={() => void handleBrowseFile('oracleTnsnamesPath')}
          placeholder="Ex: C:\oracle\product\11.2.0\dbhome_1\network\admin\tnsnames.ora"
          hint="Preenche host, porta e serviço das conexões Oracle. A pasta dele também vira o TNS_ADMIN do driver."
        />
      </SettingsCard>
    </div>
  );
};
