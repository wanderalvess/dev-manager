import { useCallback, useRef, useState } from 'react';
import { RoutineItem } from '../../../../shared/types';
import { showToast } from '../../components/ToastHost';
import { toggleRoutineFavorite } from '../../utils/routinesPageUtils';

export function useRoutinesCatalog() {
  const [routines, setRoutines] = useState<RoutineItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  // Só a leitura mais nova vale
  const seq = useRef(0);

  const loadRoutines = useCallback(async () => {
    if (!window.electronAPI) return;
    const mine = ++seq.current;
    setIsLoading(true);
    try {
      const data = await window.electronAPI.listRoutines();
      if (mine !== seq.current) return;
      setRoutines(data || []);
      setLoadError(null);
    } catch (err) {
      if (mine === seq.current) setLoadError((err as Error)?.message || 'Erro desconhecido.');
    } finally {
      if (mine === seq.current) setIsLoading(false);
    }
  }, []);

  const handleToggleFavorite = async (id: string) => {
    if (!window.electronAPI) return;
    try {
      await window.electronAPI.toggleFavoriteRoutine(id);
      setRoutines((prev) => toggleRoutineFavorite(prev, id));
    } catch (err) {
      showToast(`Não foi possível salvar a favorita: ${(err as Error)?.message || 'erro desconhecido'}`, 'error');
    }
  };

  return { routines, isLoading, loadError, loadRoutines, handleToggleFavorite };
}
