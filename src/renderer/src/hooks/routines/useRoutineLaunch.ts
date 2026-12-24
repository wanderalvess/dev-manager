import { useState, Dispatch, SetStateAction } from 'react';
import { RoutineItem, KarafWtaStatusResult } from '../../../../shared/types';
import { LaunchFeedback, buildKarafOfflineStatus } from '../../utils/routinesPageUtils';

export function useRoutineLaunch(setKarafStatus: Dispatch<SetStateAction<KarafWtaStatusResult | null>>) {
  const [runningId, setRunningId] = useState<string | null>(null);
  const [launchFeedback, setLaunchFeedback] = useState<LaunchFeedback | null>(null);

  /** Abre a rotina; devolve se o pedido de abertura deu certo. */
  const handleLaunchRoutine = async (routine: RoutineItem, forceDirect = false): Promise<boolean> => {
    setRunningId(routine.id);
    setLaunchFeedback(null);
    try {
      if (window.electronAPI) {
        console.log(`[RoutinesPage] Chamando launchRoutine para: ${routine.fullPath} (forceDirect: ${forceDirect})`);
        const result = await window.electronAPI.launchRoutine(routine.fullPath, forceDirect);
        console.log(`[RoutinesPage] Resultado da abertura:`, result);
        setLaunchFeedback({
          id: routine.id,
          routine,
          success: result.success,
          message: result.message || (result.success ? '' : 'Não foi possível iniciar a rotina.'),
          karafOffline: result.karafOffline,
          authFailed: result.authFailed,
          winthorStartOffline: result.winthorStartOffline,
          fallbackDirect: result.fallbackDirect,
          outcome: result.outcome,
          elapsedMs: result.elapsedMs,
          error: result.error
        });
        if (result.karafOffline) {
          setKarafStatus((prev) => buildKarafOfflineStatus(prev, result.message));
        } else if (result.success && !result.fallbackDirect) {
          // Em caso de sucesso pelo WinThor Start, sabemos que o Karaf está online
          setKarafStatus((prev) => (prev ? { ...prev, online: true } : null));
        }
        return result.success;
      }
    } catch (err: any) {
      console.error(`[RoutinesPage] Erro ao disparar rotina:`, err);
      setLaunchFeedback({
        id: routine.id,
        routine,
        success: false,
        message: err?.message || 'Erro inesperado ao iniciar a rotina.'
      });
    } finally {
      setRunningId(null);
    }
    return false;
  };

  return { runningId, launchFeedback, setLaunchFeedback, handleLaunchRoutine };
}
