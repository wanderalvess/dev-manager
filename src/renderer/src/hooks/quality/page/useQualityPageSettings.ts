import { useCallback, useEffect, useState } from 'react';
import type { AppSettings } from '../../../../../shared/types';
import { errorText } from '../../../utils/issueRunView';

/** Configurações lidas pelas páginas de Qualidade. `loadError` separa "não deu para ler" de "não está configurado". */
export function useQualityPageSettings(settingsVersion?: number) {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setSettings(await window.electronAPI.getSettings());
      setLoadError(null);
    } catch (err) {
      setLoadError(errorText(err));
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [settingsVersion, reload]);

  return { settings, loadError, reload };
}
