import { useState } from 'react';
import { useCopyToClipboard } from '../useCopyToClipboard';
import { requestConfirm } from '../../components/ui/confirmService';
import type { DockerDataState } from './useDockerData';
import type { ContainerErrorsState } from './useContainerErrors';

/** Troca de distro WSL, controles rápidos (terminal/terminate), IP e start do daemon. */
export function useWslDistroControls(data: DockerDataState, errors: ContainerErrorsState) {
  const { selectedDistro, setSelectedDistro, daemonStatus, setDaemonStatus, loadDockerData } = data;
  const { smartError, setSmartError, handleShowError, setErrorMessage } = errors;

  const [isSwitchingDistro, setIsSwitchingDistro] = useState<boolean>(false);
  const [isTerminatingDistro, setIsTerminatingDistro] = useState<boolean>(false);
  const [isOpeningWslTerminal, setIsOpeningWslTerminal] = useState<boolean>(false);
  const [isStartingDaemon, setIsStartingDaemon] = useState<boolean>(false);
  const { copy: copyWslIp, copiedKey: wslIpFeedback } = useCopyToClipboard();

  /** Devolve se a troca deu certo: quem ia agir nos containers da outra distro para aqui quando não deu. */
  const handleSelectDistro = async (newDistro: string): Promise<boolean> => {
    setIsSwitchingDistro(true);
    setSelectedDistro(newDistro);
    try {
      if (window.electronAPI?.setDockerTargetWslDistro) {
        const res = await window.electronAPI.setDockerTargetWslDistro(newDistro || null);
        setDaemonStatus(res);
      }
      await loadDockerData();
      return true;
    } catch (err: any) {
      // O Hub continua na distro de antes: o seletor não pode mostrar a nova.
      setSelectedDistro(selectedDistro);
      setErrorMessage(`Não foi possível trocar de distro: ${err?.message || err}`);
      return false;
    } finally {
      setIsSwitchingDistro(false);
    }
  };

  // Iniciar Docker Daemon na Distro WSL (com auto-recuperação do erro)
  const handleStartDockerDaemon = async (distro?: string) => {
    const targetDistro = distro || smartError?.distroName || selectedDistro || daemonStatus?.wslDistro;
    if (!targetDistro || !window.electronAPI?.startWslDockerDaemon) return;
    setIsStartingDaemon(true);
    try {
      const res = await window.electronAPI.startWslDockerDaemon(targetDistro);
      if (res.success) {
        const retry = smartError?.retryAction;
        setSmartError(null);
        await loadDockerData();
        if (retry) {
          await retry();
        }
      } else {
        handleShowError('Falha ao Iniciar Docker no WSL', res.message || res.error || 'Não foi possível iniciar o daemon.');
      }
    } catch (err: any) {
      handleShowError('Erro ao Iniciar Docker no WSL', err);
    } finally {
      setIsStartingDaemon(false);
    }
  };

  const handleOpenWslTerminal = async (distro?: string) => {
    const targetDistro = distro || selectedDistro || daemonStatus?.wslDistro;
    if (!targetDistro || !window.electronAPI?.openWslTerminal) return;
    setIsOpeningWslTerminal(true);
    try {
      await window.electronAPI.openWslTerminal(targetDistro);
    } catch (err: any) {
      handleShowError('Falha ao abrir terminal WSL', err);
    } finally {
      setIsOpeningWslTerminal(false);
    }
  };

  const handleTerminateDistro = async (distro?: string) => {
    const targetDistro = distro || selectedDistro || daemonStatus?.wslDistro;
    if (!targetDistro || !window.electronAPI?.terminateWslDistro) return;
    const confirmed = await requestConfirm({
      title: `Desligar a distro ${targetDistro}?`,
      message: 'Todos os containers e terminais abertos nela param. Nada é apagado: a distro liga de novo quando for usada.',
      confirmLabel: 'Desligar distro',
      tone: 'danger'
    });
    if (!confirmed) return;
    setIsTerminatingDistro(true);
    try {
      if (!(await window.electronAPI.terminateWslDistro(targetDistro))) {
        handleShowError(
          `A distro ${targetDistro} não desligou`,
          `O Windows recusou o comando. Tente num terminal: wsl --terminate ${targetDistro}`
        );
      }
      await loadDockerData();
    } catch (err: any) {
      handleShowError(`Não foi possível desligar a distro ${targetDistro}`, err);
    } finally {
      setIsTerminatingDistro(false);
    }
  };

  return {
    isSwitchingDistro,
    isTerminatingDistro,
    isOpeningWslTerminal,
    isStartingDaemon,
    copyWslIp,
    wslIpFeedback,
    handleSelectDistro,
    handleStartDockerDaemon,
    handleOpenWslTerminal,
    handleTerminateDistro
  };
}

export type WslDistroControlsState = ReturnType<typeof useWslDistroControls>;
