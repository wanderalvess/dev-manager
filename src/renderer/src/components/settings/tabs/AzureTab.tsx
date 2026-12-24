import React from 'react';
import type { AppSettings } from '../../../../../shared/types';
import { useDirsTabFields } from '../../../hooks/settings/useDirsTabFields';
import { AzureTokenCard } from '../azure/AzureTokenCard';
import { SETTINGS_CARDS_2, SETTINGS_INPUT_CLASS, SettingsCard, SettingsField } from '../SettingsCard';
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
    <div className={SETTINGS_CARDS_2} id="field-azure">
      <AzureTokenCard settings={settings} setSettings={setSettings} />
      <SettingsCard title="Pull requests e artefatos">
        <SettingsField
          label="Branch de destino do pull request"
          htmlFor="azure-target-branch"
          hint="Vem preenchida ao abrir um pull request pelo Hub. Dá para trocar na hora."
        >
          <input
            id="azure-target-branch"
            value={settings.targetPrBranch || ''}
            onChange={(e) => setField('targetPrBranch', e.target.value)}
            className={SETTINGS_INPUT_CLASS}
            placeholder="develop"
          />
          <div role="group" aria-label="Branches de destino mais usadas" className="flex flex-wrap items-center gap-2 pt-0.5">
            {presetBranches(settings).map((branch) => {
              const active = settings.targetPrBranch === branch;
              return (
                <button
                  key={branch}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setField('targetPrBranch', branch)}
                  className={`h-9 px-3 rounded-lg border text-[13px] font-mono transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring ${
                    active
                      ? 'border-primary/40 bg-accent text-accent-foreground font-semibold'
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
          label="Pasta dos artefatos"
          value={settings.azureArtifactsDir}
          onChange={(value) => setField('azureArtifactsDir', value)}
          onBrowse={() => void handleBrowseDirectory('azureArtifactsDir')}
          placeholder="%USERPROFILE%\Downloads\HubManager-Azure"
          hint="Onde o Hub grava os .zip que baixa das pipelines."
        />
      </SettingsCard>
    </div>
  );
};
