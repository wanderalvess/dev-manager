import { useState, useEffect } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { AutomationProfile } from '../../../../shared/types';
import type { EnvironmentLogEntry } from './useEnvironmentLogs';
import { showToast } from '../../components/ToastHost';
import { requestConfirm } from '../../components/ui/confirmService';

interface UseEnvironmentProfileRunOptions {
  activeProfile: AutomationProfile | null;
  refreshAllStatus: () => void;
  setLogs: Dispatch<SetStateAction<EnvironmentLogEntry[]>>;
  setActionLoading: Dispatch<SetStateAction<string | null>>;
}

/** Execução da esteira completa do perfil ativo (subir, parar, reiniciar) e progresso por etapa. */
export function useEnvironmentProfileRun({
  activeProfile,
  refreshAllStatus,
  setLogs,
  setActionLoading
}: UseEnvironmentProfileRunOptions) {
  const [isRunningProfile, setIsRunningProfile] = useState(false);
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0);
  const [activeStepTotal, setActiveStepTotal] = useState<number>(0);
  const [currentRunningStepId, setCurrentRunningStepId] = useState<string | null>(null);

  useEffect(() => {
    if (!window.electronAPI) return;
    const unsubStep = window.electronAPI.onProfileStepProgress?.((data) => {
      setActiveStepIndex(data.stepIndex);
      setActiveStepTotal(data.totalSteps);
      setCurrentRunningStepId(data.step.id);
    });
    return () => {
      if (unsubStep) unsubStep();
    };
  }, []);

  const handleRunActiveProfile = async () => {
    if (isRunningProfile || !activeProfile) return;
    if (!window.electronAPI || !window.electronAPI.runProfile) {
      setLogs((prev) => [
        ...prev,
        {
          timestamp: new Date().toLocaleTimeString(),
          type: 'error',
          message: 'Interface desktop não detectada.'
        }
      ]);
      return;
    }

    setIsRunningProfile(true);
    setActiveStepIndex(1);
    setActiveStepTotal(activeProfile.steps.filter((s) => s.enabled !== false).length);
    setLogs([]);

    try {
      const result = await window.electronAPI.runProfile(activeProfile);
      if (!result.success) showToast(result.error || 'O perfil terminou com falhas. Veja o console.', 'error');
      refreshAllStatus();
    } catch (err: any) {
      showToast(`Não foi possível subir "${activeProfile.name}": ${err?.message || err}`, 'error');
      setLogs((prev) => [
        ...prev,
        {
          timestamp: new Date().toLocaleTimeString(),
          type: 'error',
          message: `Falha na execução do perfil: ${err?.message || err}`
        }
      ]);
    } finally {
      setIsRunningProfile(false);
      setCurrentRunningStepId(null);
    }
  };

  const stopActiveProfile = async () => {
    if (!activeProfile || !window.electronAPI || !window.electronAPI.stopProfile) return;
    setActionLoading('stop-all');
    try {
      const result = await window.electronAPI.stopProfile(activeProfile);
      if (!result.success) {
        const reason = result.logs.filter((log) => log.type === 'error').at(-1)?.message;
        showToast(reason || `Nem tudo de "${activeProfile.name}" parou. Veja o console.`, 'error');
      }
    } catch (err: any) {
      showToast(`Não foi possível parar "${activeProfile.name}": ${err?.message || err}`, 'error');
    } finally {
      setActionLoading(null);
      refreshAllStatus();
    }
  };

  const handleStopActiveProfile = async () => {
    if (!activeProfile) return;
    const confirmed = await requestConfirm({
      title: `Parar "${activeProfile.name}"?`,
      message: 'O Hub para os serviços e containers das etapas ativas e encerra o que estiver usando as portas delas.',
      confirmLabel: 'Parar ambiente',
      tone: 'warning'
    });
    if (confirmed) await stopActiveProfile();
  };

  const handleRestartActiveProfile = async () => {
    if (!activeProfile) return;
    const confirmed = await requestConfirm({
      title: `Reiniciar "${activeProfile.name}"?`,
      message: 'O Hub para tudo o que as etapas ativas deixaram rodando e sobe o ambiente de novo, na ordem.',
      confirmLabel: 'Reiniciar ambiente',
      tone: 'warning'
    });
    if (!confirmed) return;
    await stopActiveProfile();
    // Mantém os botões travados na espera: um clique em Subir aqui rodaria o perfil duas vezes.
    setActionLoading('stop-all');
    await new Promise((r) => setTimeout(r, 1500));
    setActionLoading(null);
    await handleRunActiveProfile();
  };

  return {
    isRunningProfile,
    activeStepIndex,
    activeStepTotal,
    currentRunningStepId,
    handleRunActiveProfile,
    handleStopActiveProfile,
    handleRestartActiveProfile
  };
}
