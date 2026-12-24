import React from 'react';
import type { AppSettings } from '../../../../../shared/types';
import { useDirsTabFields } from '../../../hooks/settings/useDirsTabFields';
import { SettingsAdvanced, SettingsCard } from '../SettingsCard';
import { SettingsPathField } from '../SettingsPathField';

interface KarafPathsPanelProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  renderPathStatusBadge: (field: keyof AppSettings) => React.ReactNode;
  validateSinglePath: (field: keyof AppSettings, value: string) => Promise<void>;
  handleBrowseDirectory: (field: keyof AppSettings) => Promise<void>;
  handleBrowseFile: (field: keyof AppSettings) => Promise<void>;
}

/** Onde o Karaf está instalado e como subir: fica junto das credenciais, na seção Karaf. */
export const KarafPathsPanel: React.FC<KarafPathsPanelProps> = ({
  settings,
  setSettings,
  renderPathStatusBadge,
  validateSinglePath,
  handleBrowseDirectory,
  handleBrowseFile
}) => {
  const { setField, setPathField } = useDirsTabFields({ setSettings, validateSinglePath });

  return (
    <SettingsCard title="Instalação">
      <SettingsPathField
        id="field-karafPath"
        inputId="karaf-path"
        label="Pasta do Karaf"
        status={renderPathStatusBadge('karafPath')}
        value={settings.karafPath}
        onChange={(val) => setPathField('karafPath', val)}
        onBrowse={() => void handleBrowseDirectory('karafPath')}
        placeholder="Ex: C:\servers\runtime"
        hint={
          <>
            A que tem <code className="font-mono">bin\client.bat</code>. Serve para iniciar, parar, abrir o console e publicar.
          </>
        }
      />
      <SettingsAdvanced summary="Avançado: script de inicialização próprio" defaultOpen={Boolean(settings.karafScript)}>
        <SettingsPathField
          inputId="karaf-script"
          label="Script de inicialização"
          optional
          value={settings.karafScript}
          onChange={(val) => setField('karafScript', val)}
          onBrowse={() => void handleBrowseFile('karafScript')}
          placeholder="Ex: start.bat"
          hint="Em branco, o Hub usa o script padrão que achar na pasta do Karaf."
        />
      </SettingsAdvanced>
    </SettingsCard>
  );
};
