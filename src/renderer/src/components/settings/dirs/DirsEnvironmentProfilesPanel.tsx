import React from 'react';
import { Plus } from 'lucide-react';
import { AppSettings, EnvironmentProfile } from '../../../../../shared/types';
import { AppliesNowTag } from '../AppliesNowTag';
import { SETTINGS_BUTTON_CLASS, SETTINGS_TEXT_INPUT_CLASS, SettingsCard } from '../SettingsCard';
import { SettingsRemoveButton, SettingsStatus } from '../SettingsControls';

interface DirsEnvironmentProfilesPanelProps {
  settings: AppSettings;
  handleActivateEnvironmentProfile: (profile: EnvironmentProfile) => void;
  handleDeleteEnvironmentProfile: (id: string) => void;
  newEnvironmentProfileLabel: string;
  setNewEnvironmentProfileLabel: (label: string) => void;
  handleSaveCurrentAsEnvironmentProfile: () => void;
}

export const DirsEnvironmentProfilesPanel: React.FC<DirsEnvironmentProfilesPanelProps> = ({
  settings,
  handleActivateEnvironmentProfile,
  handleDeleteEnvironmentProfile,
  newEnvironmentProfileLabel,
  setNewEnvironmentProfileLabel,
  handleSaveCurrentAsEnvironmentProfile
}) => {
  const profiles = settings.environmentProfiles || [];
  return (
    <SettingsCard
      title="Presets de ambiente"
      description="Guarda com um nome as pastas (projetos, Karaf, rotinas, JDK, editor) e as portas de agora, para trocar de cliente com um clique."
      actions={<AppliesNowTag />}
    >
      {profiles.length > 0 && (
        <ul className="divide-y divide-border border-y border-border">
          {profiles.map((profile) => {
            const isActive = settings.activeEnvironmentProfileId === profile.id;
            return (
              <li key={profile.id} className="flex items-center gap-2 py-2">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-[13px] font-semibold text-foreground">
                    <span className="truncate">{profile.label}</span>
                    {isActive && <SettingsStatus tone="success">Em uso</SettingsStatus>}
                  </p>
                  <p className="truncate font-mono text-xs text-muted-foreground" title={profile.projectsPath}>
                    {profile.projectsPath}
                  </p>
                </div>
                {!isActive && (
                  <button type="button" onClick={() => handleActivateEnvironmentProfile(profile)} className={SETTINGS_BUTTON_CLASS} aria-label={`Usar o preset ${profile.label}`}>
                    Usar este
                  </button>
                )}
                <SettingsRemoveButton label={`Excluir o preset ${profile.label}`} onClick={() => handleDeleteEnvironmentProfile(profile.id)} />
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-2" data-tour="environment-profiles">
        <div className="min-w-0 flex-1 basis-52 max-w-sm">
          <input
            aria-label="Nome do novo preset"
            value={newEnvironmentProfileLabel}
            onChange={(e) => setNewEnvironmentProfileLabel(e.target.value)}
            placeholder="Nome do preset, ex: Cliente A"
            className={SETTINGS_TEXT_INPUT_CLASS}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSaveCurrentAsEnvironmentProfile();
              }
            }}
          />
        </div>
        <button
          type="button"
          onClick={handleSaveCurrentAsEnvironmentProfile}
          disabled={!newEnvironmentProfileLabel.trim()}
          className={SETTINGS_BUTTON_CLASS}
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Salvar como preset
        </button>
      </div>
    </SettingsCard>
  );
};
