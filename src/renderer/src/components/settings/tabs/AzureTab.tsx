import React from 'react';
import type { AppSettings } from '../../../../../shared/types';
import { useDirsTabFields } from '../../../hooks/settings/useDirsTabFields';
import { AzureTokenCard } from '../azure/AzureTokenCard';
import { SETTINGS_INPUT_CLASS, SettingsCard, SettingsField } from '../SettingsCard';
import { SettingsPathField } from '../SettingsPathField';

interface AzureTabProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  validateSinglePath: (field: keyof AppSettings, value: string) => Promise<void>;
  handleBrowseDirectory: (field: keyof AppSettings) => Promise<void>;
}

/** Atalhos de branch do PR: as fixas e as que a pessoa configurou (suporte e release atuais). */
function presetBranches(settings: AppSettings): string[] {
  const configured = [settings.azureSupportBranch, settings.azureReleaseBranch].map((b) => (b || '').trim()).filter(Boolean);
  return Array.from(new Set(['develop', 'master', 'main', ...configured]));
}

/** Token, destino dos pull requests e pasta dos artefatos. As rotinas do Azure ficam em WinThor & CCW. */
export const AzureTab: React.FC<AzureTabProps> = ({ settings, setSettings, validateSinglePath, handleBrowseDirectory }) => {
  const { setField } = useDirsTabFields({ setSettings, validateSinglePath });
  return (
    <div className="space-y-4" id="field-azure">
      <AzureTokenCard settings={settings} setSettings={setSettings} />
      <SettingsCard title="Pull requests e artefatos">
        <SettingsField
          label="Branch de destino do pull request"
          htmlFor="azure-target-branch"
          hint="Vem preenchida ao abrir um pull request pelo Hub. Dá para trocar na hora."
        >
          <div className="flex flex-wrap items-center gap-2">
            <input
              id="azure-target-branch"
              value={settings.targetPrBranch || ''}
              onChange={(e) => setField('targetPrBranch', e.target.value)}
              className={`${SETTINGS_INPUT_CLASS} flex-1 min-w-48`}
              placeholder="develop"
            />
            {presetBranches(settings).map((branch) => {
              const active = settings.targetPrBranch === branch;
              return (
                <button
                  key={branch}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setField('targetPrBranch', branch)}
                  className={`h-9 px-3 rounded-lg border text-xs font-mono transition-colors cursor-pointer ${
                    active
                      ? 'border-primary/40 bg-primary/10 text-primary font-semibold'
                      : 'border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted'
                  }`}
                >
                  {branch}
                </button>
              );
            })}
          </div>
        </SettingsField>
        <SettingsPathField
          inputId="azure-artifacts-dir"
          label="Pasta dos artefatos de pipeline"
          value={settings.azureArtifactsDir}
          onChange={(value) => setField('azureArtifactsDir', value)}
          onBrowse={() => void handleBrowseDirectory('azureArtifactsDir')}
          placeholder="Padrão: %USERPROFILE%\Downloads\HubManager-Azure"
          hint="Onde os .zip baixados pelo Hub são gravados."
        />
      </SettingsCard>
    </div>
  );
};
