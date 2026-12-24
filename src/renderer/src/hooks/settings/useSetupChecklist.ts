import { useMemo } from 'react';
import type { AppSettings, PathStatusInfo } from '../../../../shared/types';
import { SETTINGS_SECTIONS, type SettingsTab } from '../../components/settings/settingsSections';
import { getAppPage } from '../../utils/appPages';
import { computeSetupChecklistStatus } from '../../utils/settingsListEditors';

/** Checklist de primeira configuração: orienta o usuário novo pelas etapas essenciais, com o atalho de cada uma. */
export function useSetupChecklist(
  settings: AppSettings,
  pathStatuses: Record<string, PathStatusInfo>,
  setActiveTab: (tab: SettingsTab) => void,
  onNavigate?: (tab: string) => void
) {
  const { karafUser, karafPass, hasKarafPass, databaseConnections, karafEnvironment, karafDockerContainer, activeEnvironment } = settings;

  const checklist = useMemo(() => {
    const toDirs = { action: () => setActiveTab('dirs'), actionLabel: `Resolver em ${SETTINGS_SECTIONS.dirs.label}` };
    const toKaraf = { action: () => setActiveTab('karaf'), actionLabel: `Resolver em ${SETTINGS_SECTIONS.karaf.label}` };
    const actionsById: Record<string, { action: () => void; actionLabel: string }> = {
      dirs: toDirs,
      'karaf-path': toKaraf,
      ide: toDirs,
      'karaf-creds': toKaraf,
      database: { action: () => onNavigate?.('database'), actionLabel: `Abrir ${getAppPage('database').label}` }
    };
    return computeSetupChecklistStatus(
      { karafUser, karafPass, hasKarafPass, databaseConnections, karafEnvironment, karafDockerContainer, activeEnvironment },
      pathStatuses
    ).map((item) => ({
      ...item,
      ...actionsById[item.id]
    }));
  }, [
    pathStatuses,
    karafUser,
    karafPass,
    hasKarafPass,
    databaseConnections,
    karafEnvironment,
    karafDockerContainer,
    activeEnvironment,
    setActiveTab,
    onNavigate
  ]);

  return { checklist, pendingCount: checklist.filter((item) => !item.done).length };
}
