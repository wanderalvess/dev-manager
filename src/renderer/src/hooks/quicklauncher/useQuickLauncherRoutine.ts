import { useCallback, useEffect, useRef } from 'react';
import type { RoutineItem } from '../../../../shared/types';
import { showToast } from '../../components/ToastHost';
import { launchAndReport } from '../../utils/quickLauncherItems';
import { useRoutineRequirements } from '../routines/useRoutineRequirements';

/** A conferência costuma responder antes disso; só avisa quando a espera seria percebida. */
const SLOW_CHECK_MS = 700;

const launch = (routine: RoutineItem) =>
  launchAndReport(routine, {
    launchRoutine: async (fullPath) => window.electronAPI?.launchRoutine(fullPath),
    onLaunchError: (message) => showToast(message, 'error')
  });

/** Abre a rotina escolhida na busca rápida com a mesma conferência do banco da tela Rotinas. */
export function useQuickLauncherRoutine() {
  const requirements = useRoutineRequirements(launch);
  const { checkingId } = requirements;

  // A busca já fechou: sem o aviso, os segundos de conferência pareceriam um clique perdido
  useEffect(() => {
    if (!checkingId) return;
    const timer = setTimeout(() => showToast(`Conferindo o que a rotina ${checkingId} exige do banco antes de abrir.`, 'info'), SLOW_CHECK_MS);
    return () => clearTimeout(timer);
  }, [checkingId]);

  // Função estável para a lista da busca não ser remontada a cada render
  const latest = useRef(requirements);
  useEffect(() => {
    latest.current = requirements;
  });
  const openRoutine = useCallback((routine: RoutineItem) => {
    const { checkingId: busy, open } = latest.current;
    // Uma abertura nova cancelaria a que está em conferência, e a primeira rotina não abriria sem ninguém saber
    if (busy) showToast(`Ainda conferindo a rotina ${busy}. Abra a ${routine.id} em seguida.`, 'info');
    else void open(routine);
  }, []);

  return { requirements, openRoutine };
}
