import { useEffect, useState } from 'react';

/** Branch alvo de PR: segue o padrão das configurações até a pessoa escolher outra. */
export function useGitSettingsSync(settingsVersion: number | undefined, onRefreshProjects: () => void | Promise<void>) {
  /** Nulo = seguir o padrão. */
  const [manualTarget, setManualTarget] = useState<string | null>(null);
  const [preferredTarget, setPreferredTarget] = useState<string>('');

  useEffect(() => {
    window.electronAPI
      ?.getSettings?.()
      .then((st) => setPreferredTarget(st.targetPrBranch || ''))
      .catch(() => {});
    if (settingsVersion && settingsVersion > 0) {
      onRefreshProjects();
    }
  }, [settingsVersion, onRefreshProjects]);

  return { targetBranch: manualTarget ?? (preferredTarget || 'develop'), setTargetBranch: setManualTarget, preferredTarget };
}
