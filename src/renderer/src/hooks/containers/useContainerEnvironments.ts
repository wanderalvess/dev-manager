import { useState, useEffect, useCallback } from 'react';
import type { ContainerEnvironment } from '../../../../shared/types';
import type { StartEnvResult } from '../../../../shared/infrEnvStart';
import { describeCapture } from '../../../../shared/infrStartCapture';
import { showToast } from '../../components/ToastHost';
import { requestConfirm } from '../../components/ui/confirmService';
import {
  buildStartSlots,
  buildStopOrder,
  buildDefaultWinThorSequence,
  findDefaultWinThorEnvironment
} from '../../utils/dockerSequenceUtils';
import type { DockerDataState } from './useDockerData';
import type { ContainerErrorsState } from './useContainerErrors';
import type { WslDistroControlsState } from './useWslDistroControls';
import type { SequenceProgressState } from './useContainerSequenceProgress';
import { ipcErrorText } from '../../utils/ipcErrorText';

/** Grupos/ambientes do container-manager: CRUD, editor e sequências de start/stop. */
export function useContainerEnvironments(
  data: DockerDataState,
  errors: ContainerErrorsState,
  wsl: WslDistroControlsState,
  sequence: SequenceProgressState
) {
  const { containers, selectedDistro, loadDockerData } = data;
  const { handleShowError, setErrorMessage } = errors;
  const { setSequenceProgress } = sequence;

  const [environments, setEnvironments] = useState<ContainerEnvironment[]>([]);
  const [environmentsError, setEnvironmentsError] = useState<string | null>(null);
  const [isCreatingEnv, setIsCreatingEnv] = useState<boolean>(false);
  const [envToDelete, setEnvToDelete] = useState<ContainerEnvironment | null>(null);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [editingEnv, setEditingEnv] = useState<ContainerEnvironment | null>(null);
  const [preselectedForGroup, setPreselectedForGroup] = useState<string[]>([]);

  const loadEnvironments = useCallback(async () => {
    if (!window.electronAPI?.getContainerEnvironments) return;
    try {
      const result = await window.electronAPI.getContainerEnvironments();
      if (Array.isArray(result?.environments)) {
        setEnvironments(result.environments);
      }
      setEnvironmentsError(null);
    } catch (err: any) {
      setEnvironmentsError(ipcErrorText(err));
    }
  }, []);

  useEffect(() => {
    loadEnvironments();
  }, [loadEnvironments]);

  const openCreateGroup = (preselectedNames: string[] = []) => {
    setEditingEnv(null);
    setPreselectedForGroup(preselectedNames);
    setIsCreatingEnv(true);
  };

  const openEditGroup = (env: ContainerEnvironment) => {
    setEditingEnv(env);
    setIsCreatingEnv(true);
  };

  const closeEnvironmentEditor = () => {
    setIsCreatingEnv(false);
    setEditingEnv(null);
    setPreselectedForGroup([]);
  };

  const handleStartEnvironment = async (env: ContainerEnvironment) => {
    if (!window.electronAPI?.startContainerSequence) return;
    const slots = buildStartSlots(env);

    if (slots.length === 0) {
      handleShowError('Grupo Inválido', `O grupo "${env.name}" não possui containers configurados.`);
      return;
    }

    if (env.wslDistro && env.wslDistro !== selectedDistro && !(await wsl.handleSelectDistro(env.wslDistro))) return;

    setActiveGroupId(env.id);
    setSequenceProgress({ running: true, index: 1, total: slots.length, currentName: slots[0].name });
    try {
      const res = await window.electronAPI.startContainerSequence(slots);
      if (!res.success) {
        handleShowError(`Falha no grupo "${env.name}"`, res.error || 'Erro desconhecido ao subir containers', {
          distroName: env.wslDistro || selectedDistro,
          containerName: res.failed,
          retryAction: () => handleStartEnvironment(env)
        });
      }
      await loadDockerData();
    } catch (err: any) {
      handleShowError(`Erro ao iniciar grupo "${env.name}"`, err, {
        distroName: env.wslDistro || selectedDistro,
        retryAction: () => handleStartEnvironment(env)
      });
    } finally {
      setActiveGroupId(null);
      setSequenceProgress({ running: false });
    }
  };

  /** `kind`: "grupo" é o que a pessoa salvou; "ambiente" é o agrupamento automático do WinThor. */
  const handleStopEnvironment = async (env: ContainerEnvironment, kind: 'grupo' | 'ambiente' = 'grupo') => {
    const names = buildStopOrder(env);
    if (names.length === 0) {
      handleShowError(`O ${kind} "${env.name}" está vazio`, 'Não há containers para parar.');
      return;
    }
    const confirmed = await requestConfirm({
      title: `Parar o ${kind} "${env.name}"?`,
      message: `Os containers param nesta ordem: ${names.join(', ')}.`,
      confirmLabel: `Parar ${kind}`,
      tone: 'warning'
    });
    if (!confirmed) return;

    // Os nomes valem na distro do grupo: sem trocar, pararia containers homônimos da distro errada
    if (env.wslDistro && env.wslDistro !== selectedDistro && !(await wsl.handleSelectDistro(env.wslDistro))) return;

    setActiveGroupId(env.id);
    setSequenceProgress({ running: true, index: 1, total: names.length, currentName: names[0] });
    try {
      const res = await window.electronAPI.stopContainerSequence(names);
      if (!res.success) {
        handleShowError(`Não foi possível parar o ${kind} "${env.name}"`, res.error || 'Erro ao parar containers', {
          distroName: env.wslDistro || selectedDistro,
          containerName: res.failed
        });
      }
      await loadDockerData();
    } catch (err: any) {
      handleShowError(`Não foi possível parar o ${kind} "${env.name}"`, err);
      await loadDockerData();
    } finally {
      setActiveGroupId(null);
      setSequenceProgress({ running: false });
    }
  };

  /**
   * Sobe o ambiente ativo esperando cada parte ficar pronta: o banco saudável, a API do WTA, o login e só então o
   * WSH (que reinicia em loop sem a configuração inicial do WTA). Devolve o resultado para a tela mostrar os avisos.
   */
  const handleStartActiveEnvironment = async (group: ContainerEnvironment): Promise<StartEnvResult | undefined> => {
    const api = window.electronAPI;
    if (!api?.startInfrEnvironment) {
      await handleStartEnvironment(group);
      return undefined;
    }
    const first = group.containers[0];
    const distro = group.wslDistro || selectedDistro || undefined;
    setActiveGroupId(group.id);
    setSequenceProgress({ running: true, index: 1, total: Math.max(group.containers.length, 1), currentName: typeof first === 'string' ? first : first?.name });
    try {
      const res = await api.startInfrEnvironment({ distro, name: group.name });
      if (!res.success) {
        handleShowError(`Falha ao subir o ambiente "${group.name}"`, res.error || 'Erro desconhecido ao subir o ambiente', {
          distroName: distro,
          containerName: res.failed,
          retryAction: async () => {
            await handleStartActiveEnvironment(group);
          }
        });
      } else {
        if (res.notes.length) showToast(`Ambiente ${group.name}: nem tudo subiu. Veja o aviso sob o seletor de ambiente.`, 'info');
        else showToast(`${res.started.length ? `Ambiente ${group.name} no ar.` : `O ambiente ${group.name} já estava no ar.`}${res.capture ? ` ${describeCapture(res.capture)}` : ''}`, 'success');
      }
      await loadDockerData();
      return res;
    } catch (err: any) {
      handleShowError(`Erro ao subir o ambiente "${group.name}"`, err, { distroName: distro, retryAction: async () => {
            await handleStartActiveEnvironment(group);
          } });
      return undefined;
    } finally {
      setActiveGroupId(null);
      setSequenceProgress({ running: false });
    }
  };

  /** Com um ambiente ativo sobe os containers dele; sem, o grupo padrão ou os containers que parecem do WinThor. */
  const handleStartWinThorSequence = async (activeGroup?: ContainerEnvironment): Promise<StartEnvResult | undefined> => {
    if (activeGroup) return handleStartActiveEnvironment(activeGroup);
    const defaultEnv = findDefaultWinThorEnvironment(environments);
    if (defaultEnv) {
      await handleStartEnvironment(defaultEnv);
      return undefined;
    }
    const slots = buildDefaultWinThorSequence(containers);
    setSequenceProgress({ running: true, index: 1, total: slots.length, currentName: slots[0].name });
    try {
      const res = await window.electronAPI.startContainerSequence(slots);
      if (!res.success) {
        handleShowError('Não foi possível subir o WinThor', res.error || 'Erro ao subir containers', { containerName: res.failed });
      }
    } catch (err: any) {
      handleShowError('Não foi possível subir o WinThor', err);
    } finally {
      setSequenceProgress({ running: false });
    }
    await loadDockerData();
    return undefined;
  };

  const handleSaveEnvironment = async (env: ContainerEnvironment) => {
    if (!env || !env.name.trim() || !window.electronAPI?.saveContainerEnvironment) return;
    try {
      if (!(await window.electronAPI.saveContainerEnvironment(env))) {
        setErrorMessage(`O grupo "${env.name}" não foi salvo. Tente de novo.`);
        return;
      }
      closeEnvironmentEditor();
      await loadEnvironments();
    } catch (err: any) {
      setErrorMessage(`Falha ao salvar grupo: ${ipcErrorText(err)}`);
    }
  };

  const handleDeleteEnvironment = async (id: string) => {
    if (!window.electronAPI?.deleteContainerEnvironment) return;
    try {
      if (!(await window.electronAPI.deleteContainerEnvironment(id))) setErrorMessage('O grupo não foi excluído. Tente de novo.');
      await loadEnvironments();
    } catch (err: any) {
      setErrorMessage(`Falha ao excluir grupo: ${ipcErrorText(err)}`);
    }
  };

  return {
    environments,
    environmentsError,
    isCreatingEnv,
    envToDelete,
    setEnvToDelete,
    activeGroupId,
    editingEnv,
    preselectedForGroup,
    loadEnvironments,
    openCreateGroup,
    openEditGroup,
    closeEnvironmentEditor,
    handleStartEnvironment,
    handleStopEnvironment,
    handleStartActiveEnvironment,
    handleStartWinThorSequence,
    handleSaveEnvironment,
    handleDeleteEnvironment
  };
}

export type ContainerEnvironmentsState = ReturnType<typeof useContainerEnvironments>;
