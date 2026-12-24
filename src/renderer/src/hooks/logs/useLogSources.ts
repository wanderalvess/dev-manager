import { useState, useEffect, useCallback, useMemo } from 'react';
import { RealtimeLogSource, AppSettings } from '../../../../shared/types';
import { showToast } from '../../components/ToastHost';
import { resolveActiveSourceId } from '../../utils/logTailBuffer';

export const EMPTY_LOG_SOURCE: RealtimeLogSource = {
  id: '',
  name: '',
  filePath: '',
  encoding: 'utf-8',
  enabled: false
};

const messageOf = (err: unknown) => (err as Error)?.message || String(err);

/** Arquivos de log salvos em AppSettings e o que está aberto na tela. */
export function useLogSources(settingsVersion?: number) {
  const [sources, setSources] = useState<RealtimeLogSource[]>([]);
  const [activeSourceId, setActiveSourceId] = useState<string>('');
  const [isLoaded, setIsLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const activeSource = useMemo(() => {
    return sources.find((s) => s.id === activeSourceId) || sources[0] || EMPTY_LOG_SOURCE;
  }, [sources, activeSourceId]);

  const loadSavedSources = useCallback(async () => {
    if (!window.electronAPI?.getSettings) return;
    try {
      const settings: AppSettings = await window.electronAPI.getSettings();
      const saved = Array.isArray(settings.realtimeLogSources) ? settings.realtimeLogSources : [];
      setSources(saved);
      setActiveSourceId((current) => resolveActiveSourceId(saved, current, settings.activeLogSourceId));
      setLoadError(null);
      setIsLoaded(true);
    } catch (err) {
      setLoadError(messageOf(err));
    }
  }, []);

  useEffect(() => {
    loadSavedSources();
  }, [loadSavedSources, settingsVersion]);

  /** Salva a lista e só então atualiza a tela; em falha avisa e deixa tudo como estava. */
  const persistSources = useCallback(
    async (newSources: RealtimeLogSource[], newActiveId?: string): Promise<boolean> => {
      const nextActiveId = resolveActiveSourceId(newSources, newActiveId ?? activeSourceId);
      try {
        await window.electronAPI.saveSettings({ realtimeLogSources: newSources, activeLogSourceId: nextActiveId });
      } catch (err) {
        showToast(`Não foi possível salvar os arquivos de log: ${messageOf(err)}`, 'error');
        return false;
      }
      setSources(newSources);
      setActiveSourceId(nextActiveId);
      return true;
    },
    [activeSourceId]
  );

  /** Abre outro arquivo e o guarda para a próxima vez que o Hub abrir. */
  const selectSource = useCallback((id: string) => {
    setActiveSourceId(id);
    window.electronAPI?.saveSettings?.({ activeLogSourceId: id }).catch((err) => {
      console.warn('[LogsPage] Não foi possível guardar o arquivo aberto:', err);
    });
  }, []);

  return { sources, selectSource, activeSource, persistSources, isLoaded, loadError, reloadSources: loadSavedSources };
}
