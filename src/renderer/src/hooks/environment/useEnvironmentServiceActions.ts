import { useState } from 'react';
import type { ProcessStatus, ServiceStatus } from '../../../../shared/types';
import { requestConfirm } from '../../components/ui/confirmService';
import { showToast } from '../../components/ToastHost';

interface UseEnvironmentServiceActionsOptions {
  /** Serviços da lista monitorada (sem os que entraram só por estarem nas etapas do perfil). */
  services: ServiceStatus[];
  refreshAllStatus: () => void;
}

const failedNames = (results: Record<string, boolean> | null | undefined, targets: string[]): string[] =>
  targets.filter((name) => !results?.[name]);

const plural = (count: number) => `${count} ${count === 1 ? 'serviço' : 'serviços'}`;

/** Ações de serviços Windows e processos conflitantes (individuais e em lote). */
export function useEnvironmentServiceActions({ services, refreshAllStatus }: UseEnvironmentServiceActionsOptions) {
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  /** Roda a ação e avisa a falha com o nome do alvo: sem isso, clicar e nada mudar parece defeito da tela. */
  const run = async (key: string, errorMessage: string, task: () => Promise<boolean>) => {
    setActionLoading(key);
    try {
      if (!(await task())) showToast(errorMessage, 'error');
    } catch (err: any) {
      showToast(`${errorMessage} ${err?.message || err}`, 'error');
    } finally {
      setActionLoading(null);
      refreshAllStatus();
    }
  };

  const labelOf = (name: string) => services.find((s) => s.name === name)?.displayName || name;

  const handleStartService = (name: string) =>
    run(`start-${name}`, `Não foi possível iniciar o serviço ${labelOf(name)}. Confira se o Hub está aberto como administrador.`, () =>
      window.electronAPI.startService(name)
    );

  const handleStopService = async (name: string) => {
    const confirmed = await requestConfirm({
      title: `Parar ${labelOf(name)}?`,
      message: 'Os programas que dependem deste serviço param de responder até ele ser iniciado de novo.',
      confirmLabel: 'Parar serviço',
      tone: 'warning'
    });
    if (!confirmed) return;
    await run(`stop-${name}`, `Não foi possível parar o serviço ${labelOf(name)}. Confira se o Hub está aberto como administrador.`, () =>
      window.electronAPI.stopService(name)
    );
  };

  const runBatch = async (key: string, verb: string, targets: string[], action: (names: string[]) => Promise<Record<string, boolean>>) => {
    setActionLoading(key);
    try {
      const failed = failedNames(await action(targets), targets);
      if (failed.length > 0) {
        showToast(`Não foi possível ${verb}: ${failed.map(labelOf).join(', ')}. Confira se o Hub está aberto como administrador.`, 'error');
      }
    } catch (err: any) {
      showToast(`Não foi possível ${verb} os serviços. ${err?.message || err}`, 'error');
    } finally {
      setActionLoading(null);
      refreshAllStatus();
    }
  };

  const handleBatchStopServices = async () => {
    const targets = services.filter((s) => s.state === 'RUNNING').map((s) => s.name);
    if (targets.length === 0) return;
    const confirmed = await requestConfirm({
      title: `Parar ${plural(targets.length)}?`,
      message: targets.map(labelOf).join(', '),
      confirmLabel: 'Parar todos',
      tone: 'warning'
    });
    if (confirmed) await runBatch('batch-stop-srv', 'parar', targets, (names) => window.electronAPI.batchStopServices(names));
  };

  const handleBatchStartServices = async () => {
    const targets = services.filter((s) => s.state !== 'RUNNING' && s.state !== 'NOT_INSTALLED').map((s) => s.name);
    if (targets.length > 0) await runBatch('batch-start-srv', 'iniciar', targets, (names) => window.electronAPI.batchStartServices(names));
  };

  const handleKillProcess = async (process: ProcessStatus) => {
    const confirmed = await requestConfirm({
      title: `Encerrar ${process.name}?`,
      message: `${process.pid ? `PID ${process.pid}. ` : ''}O processo é encerrado à força e o que não foi salvo nele se perde.`,
      confirmLabel: 'Encerrar',
      tone: 'danger'
    });
    if (!confirmed) return;
    await run(`kill-${process.name}`, `Não foi possível encerrar ${process.name}.`, async () =>
      Boolean((await window.electronAPI.batchKillProcesses([process.name]))[process.name])
    );
  };

  return {
    actionLoading,
    setActionLoading,
    handleStartService,
    handleStopService,
    handleBatchStopServices,
    handleBatchStartServices,
    handleKillProcess
  };
}
