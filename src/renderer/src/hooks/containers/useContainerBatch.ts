import { useState, useCallback } from 'react';
import type { DockerContainerInfo } from '../../../../shared/types';
import { getSelectedContainerNames } from '../../utils/dockerSequenceUtils';
import { cleanContainerName, toggleSelectVisible } from '../../utils/containerListFilters';
import { requestConfirm } from '../../components/ui/confirmService';
import type { DockerDataState } from './useDockerData';
import type { ContainerErrorsState } from './useContainerErrors';
import type { SequenceProgressState } from './useContainerSequenceProgress';

const confirmBatch = (verb: 'Parar' | 'Reiniciar', names: string[]) =>
  requestConfirm({
    title: names.length === 1 ? `${verb} o container "${names[0]}"?` : `${verb} ${names.length} containers?`,
    message:
      verb === 'Parar'
        ? 'Quem estiver usando perde a conexão até eles subirem de novo.'
        : 'Quem estiver usando perde a conexão enquanto eles reiniciam.',
    details: names.length > 1 ? names.join(', ') : undefined,
    confirmLabel: verb,
    tone: 'warning'
  });

/** Seleção múltipla e ações em lote (start/stop em sequência, restart serial). */
export function useContainerBatch(
  data: DockerDataState,
  errors: ContainerErrorsState,
  sequence: SequenceProgressState,
  filteredContainers: DockerContainerInfo[],
  onCreateGroup: (preselectedNames: string[]) => void
) {
  const { containers, loadDockerData } = data;
  const { handleShowError } = errors;
  const { setSequenceProgress } = sequence;

  const [selectedContainerIds, setSelectedContainerIds] = useState<Set<string>>(new Set());
  const [isExecutingBatch, setIsExecutingBatch] = useState<boolean>(false);
  const [batchActionType, setBatchActionType] = useState<'start' | 'stop' | 'restart' | null>(null);

  const handleToggleSelectContainer = useCallback((containerId: string) => {
    setSelectedContainerIds((prev) => {
      const next = new Set(prev);
      if (next.has(containerId)) {
        next.delete(containerId);
      } else {
        next.add(containerId);
      }
      return next;
    });
  }, []);

  const handleToggleSelectAll = useCallback(() => {
    setSelectedContainerIds((prev) => toggleSelectVisible(prev, filteredContainers));
  }, [filteredContainers]);

  const handleClearSelection = useCallback(() => {
    setSelectedContainerIds(new Set());
  }, []);

  const handleBatchStart = async () => {
    const names = getSelectedContainerNames(containers, selectedContainerIds);
    if (names.length === 0) return;

    setIsExecutingBatch(true);
    setBatchActionType('start');
    const slots = names.map((name) => ({ name }));

    setSequenceProgress({ running: true, index: 1, total: slots.length, currentName: slots[0].name });
    try {
      if (window.electronAPI?.startContainerSequence) {
        const res = await window.electronAPI.startContainerSequence(slots);
        if (!res.success) {
          handleShowError('Falha ao subir containers selecionados', res.error || 'Erro ao iniciar containers');
        }
      } else {
        for (const slot of slots) {
          await window.electronAPI?.startDockerContainer(slot.name);
        }
      }
      await loadDockerData();
    } catch (err: any) {
      handleShowError('Erro ao iniciar containers selecionados', err);
    } finally {
      setIsExecutingBatch(false);
      setBatchActionType(null);
      setSequenceProgress({ running: false });
    }
  };

  const handleBatchStop = async () => {
    const names = getSelectedContainerNames(containers, selectedContainerIds);
    if (names.length === 0 || !(await confirmBatch('Parar', names))) return;

    setIsExecutingBatch(true);
    setBatchActionType('stop');

    setSequenceProgress({ running: true, index: 1, total: names.length, currentName: names[0] });
    try {
      if ((window.electronAPI as any)?.stopContainerSequence) {
        const res = await (window.electronAPI as any).stopContainerSequence(names);
        if (!res.success) {
          handleShowError('Falha ao parar containers selecionados', res.error || 'Erro ao parar containers');
        }
      } else {
        for (const name of names) {
          await window.electronAPI?.stopDockerContainer(name);
        }
      }
      await loadDockerData();
    } catch (err: any) {
      handleShowError('Erro ao parar containers selecionados', err);
    } finally {
      setIsExecutingBatch(false);
      setBatchActionType(null);
      setSequenceProgress({ running: false });
    }
  };

  const handleBatchRestart = async () => {
    const targetContainers = containers.filter((c) => selectedContainerIds.has(c.id));
    if (targetContainers.length === 0) return;
    if (!(await confirmBatch('Reiniciar', targetContainers.map(cleanContainerName)))) return;

    setIsExecutingBatch(true);
    setBatchActionType('restart');
    // Um que falha não impede os outros: no fim a pessoa vê quais ficaram para trás e por quê
    const failures: string[] = [];
    try {
      for (const c of targetContainers) {
        try {
          if (!(await window.electronAPI.restartDockerContainer(c.id))) failures.push(cleanContainerName(c));
        } catch (err: any) {
          failures.push(`${cleanContainerName(c)}: ${err?.message || err}`);
        }
      }
      if (failures.length > 0) handleShowError('Alguns containers não reiniciaram', failures.join('\n'));
      await loadDockerData();
    } finally {
      setIsExecutingBatch(false);
      setBatchActionType(null);
    }
  };

  const handleCreateGroupFromSelection = () => {
    onCreateGroup(getSelectedContainerNames(containers, selectedContainerIds));
  };

  return {
    selectedContainerIds,
    isExecutingBatch,
    batchActionType,
    handleToggleSelectContainer,
    handleToggleSelectAll,
    handleClearSelection,
    handleBatchStart,
    handleBatchStop,
    handleBatchRestart,
    handleCreateGroupFromSelection
  };
}

export type ContainerBatchState = ReturnType<typeof useContainerBatch>;
