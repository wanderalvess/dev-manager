import { useState } from 'react';
import type { AppSettings, EnvironmentProfile } from '../../../../shared/types';
import { showToast } from '../../components/ToastHost';
import { requestConfirm } from '../../components/ui/confirmService';

/** Campos que compõem um preset de ambiente: os mesmos que EnvironmentProfile declara em shared/types. */
const ENVIRONMENT_PROFILE_FIELDS = [
  'projectsPath',
  'karafPath',
  'jdkPath',
  'intellijPath',
  'appPath',
  'webPort',
  'karafSshPort',
  'karafDebugPort',
  'monitoredPorts'
] as const;

/**
 * Presets de ambiente (ex.: "Cliente A", "Homologação"). Diferente do resto da tela, salvar/ativar/excluir aqui grava
 * na hora, só os campos do preset, sem esperar a barra "Salvar alterações". A tela só muda depois que gravou.
 */
export function useEnvironmentProfiles(
  settings: AppSettings,
  saveNow: (patch: Partial<AppSettings>) => Promise<AppSettings>,
  validateAllPaths: (settings: AppSettings) => Promise<void>
) {
  const [newEnvironmentProfileLabel, setNewEnvironmentProfileLabel] = useState('');
  const profiles = settings.environmentProfiles || [];

  const save = async (patch: Partial<AppSettings>, failure: string): Promise<boolean> => {
    try {
      await saveNow(patch);
      return true;
    } catch (err) {
      showToast(`${failure}: ${err instanceof Error ? err.message : String(err)}`, 'error');
      return false;
    }
  };

  const handleSaveCurrentAsEnvironmentProfile = async () => {
    const label = newEnvironmentProfileLabel.trim();
    if (!label) return;
    const profile: EnvironmentProfile = { id: `envprofile_${Date.now()}`, label };
    for (const field of ENVIRONMENT_PROFILE_FIELDS) {
      Object.assign(profile, { [field]: settings[field] });
    }
    if (await save({ environmentProfiles: [...profiles, profile] }, 'O preset não foi salvo')) setNewEnvironmentProfileLabel('');
  };

  const handleActivateEnvironmentProfile = async (profile: EnvironmentProfile) => {
    const patch: Partial<AppSettings> = { activeEnvironmentProfileId: profile.id };
    for (const field of ENVIRONMENT_PROFILE_FIELDS) {
      if (profile[field] !== undefined) Object.assign(patch, { [field]: profile[field] });
    }
    if (await save(patch, 'O preset não foi ativado')) await validateAllPaths({ ...settings, ...patch });
  };

  const handleDeleteEnvironmentProfile = async (id: string) => {
    const profile = profiles.find((p) => p.id === id);
    if (!profile) return;
    const confirmed = await requestConfirm({
      title: `Excluir o preset "${profile.label}"?`,
      message: 'Os caminhos e portas em uso não mudam; só o preset deixa de existir.',
      confirmLabel: 'Excluir',
      tone: 'danger'
    });
    if (confirmed) await save({ environmentProfiles: profiles.filter((p) => p.id !== id) }, 'O preset não foi excluído');
  };

  return {
    newEnvironmentProfileLabel,
    setNewEnvironmentProfileLabel,
    handleSaveCurrentAsEnvironmentProfile,
    handleActivateEnvironmentProfile,
    handleDeleteEnvironmentProfile
  };
}
