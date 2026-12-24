import { useState } from 'react';
import type { AutomationProfile, AutomationStep } from '../../../../shared/types';
import { requestConfirm } from '../../components/ui/confirmService';
import { showToast } from '../../components/ToastHost';

export type StepAction = 'run' | 'stop' | 'restart';

interface UseEnvironmentStepActionsOptions {
  activeProfile: AutomationProfile | null;
  refreshAllStatus: () => void;
}

/** Ações individuais (subir / parar / reiniciar) de uma etapa do perfil, com estado de carregamento por etapa. */
export function useEnvironmentStepActions({ activeProfile, refreshAllStatus }: UseEnvironmentStepActionsOptions) {
  const [stepActionLoading, setStepActionLoading] = useState<Record<string, StepAction>>({});

  const runStepAction = async (step: AutomationStep, action: StepAction, verb: string, task: () => Promise<boolean>, refreshDelay = 0) => {
    setStepActionLoading((prev) => ({ ...prev, [step.id]: action }));
    const failure = `Não foi possível ${verb} "${step.name}".`;
    try {
      if (!(await task())) showToast(`${failure} Veja o motivo no console.`, 'error');
    } catch (err: any) {
      showToast(`${failure} ${err?.message || err}`, 'error');
    } finally {
      setStepActionLoading((prev) => {
        const copy = { ...prev };
        delete copy[step.id];
        return copy;
      });
      setTimeout(refreshAllStatus, refreshDelay);
    }
  };

  const handleRunStep = async (step: AutomationStep, portInUse = false) => {
    if (step.type === 'kill-port' && portInUse) {
      const confirmed = await requestConfirm({
        title: `Liberar a porta ${step.port}?`,
        message: 'O processo que está usando essa porta é encerrado à força.',
        confirmLabel: 'Liberar porta',
        tone: 'danger'
      });
      if (!confirmed) return;
    }
    await runStepAction(step, 'run', 'executar', () => window.electronAPI.runProfileStep(step, activeProfile?.name), 2000);
  };

  const handleStopStep = async (step: AutomationStep, pid?: string) => {
    const isKill = step.type === 'kill-process';
    const confirmed = await requestConfirm({
      title: isKill ? `Encerrar ${step.targetName || step.name}?` : `Parar "${step.name}"?`,
      message: isKill
        ? `${pid ? `PID ${pid}. ` : ''}O processo é encerrado à força e o que não foi salvo nele se perde.`
        : `O que esta etapa deixou rodando${step.port ? ` na porta ${step.port}` : ''} é encerrado.`,
      confirmLabel: isKill ? 'Encerrar' : 'Parar',
      tone: isKill ? 'danger' : 'warning'
    });
    if (!confirmed) return;
    await runStepAction(step, 'stop', isKill ? 'encerrar' : 'parar', () => window.electronAPI.stopProfileStep(step));
  };

  // Botão único de serviço (service-start/service-stop): a ação segue o estado real
  // do serviço, não o step.type configurado — esse é reservado pra quando o perfil
  // inteiro roda em sequência (executeProfile).
  const handleToggleServiceStep = async (step: AutomationStep, shouldStop: boolean) => {
    const target = step.targetName || step.name;
    if (shouldStop) {
      const confirmed = await requestConfirm({
        title: `Parar o serviço ${target}?`,
        message: 'Os programas que dependem dele param de responder até ele ser iniciado de novo.',
        confirmLabel: 'Parar serviço',
        tone: 'warning'
      });
      if (!confirmed) return;
      await runStepAction(step, 'stop', 'parar o serviço de', () => window.electronAPI.stopService(target), 1500);
      return;
    }
    await runStepAction(step, 'run', 'iniciar o serviço de', () => window.electronAPI.startService(target), 1500);
  };

  const handleRestartStep = async (step: AutomationStep) => {
    const confirmed = await requestConfirm({
      title: `Reiniciar "${step.name}"?`,
      message: 'A etapa é parada e sobe de novo.',
      confirmLabel: 'Reiniciar',
      tone: 'warning'
    });
    if (!confirmed) return;
    await runStepAction(step, 'restart', 'reiniciar', () => window.electronAPI.restartProfileStep(step, activeProfile?.name), 2000);
  };

  return { stepActionLoading, handleRunStep, handleStopStep, handleToggleServiceStep, handleRestartStep };
}
