import { useState } from 'react';
import type { DeployProfile, DeployProfileHistoryEntry } from '../../../../shared/types';
import { showToast } from '../../components/ToastHost';
import { requestConfirm } from '../../components/ui/confirmService';

export function useDeployModals() {
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<DeployProfile | null>(null);
  const [isBundlesModalOpen, setIsBundlesModalOpen] = useState<boolean>(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState<boolean>(false);
  const [isQueueModalOpen, setIsQueueModalOpen] = useState<boolean>(false);
  const [isChainModalOpen, setIsChainModalOpen] = useState<boolean>(false);
  const [historyList, setHistoryList] = useState<DeployProfileHistoryEntry[]>([]);

  const openProfileEditor = (profile: DeployProfile | null) => {
    setEditingProfile(profile);
    setIsProfileModalOpen(true);
  };

  const closeProfileEditor = () => {
    setIsProfileModalOpen(false);
    setEditingProfile(null);
  };

  const handleOpenHistory = async () => {
    try {
      const history = await window.electronAPI?.getDeployProfileHistory?.();
      setHistoryList(history || []);
      setIsHistoryModalOpen(true);
    } catch (err: any) {
      // Não abre vazio: pareceria que nunca houve execução.
      showToast(`Não foi possível ler o histórico: ${err?.message || err}`, 'error');
    }
  };

  const handleClearHistory = async () => {
    if (!window.electronAPI?.clearDeployProfileHistory) return;
    const confirmed = await requestConfirm({
      title: 'Limpar o histórico de deploy?',
      message: 'Os registros de todos os perfis são apagados e não dá para recuperar. Os perfis continuam.',
      confirmLabel: 'Limpar histórico',
      tone: 'danger'
    });
    if (!confirmed) return;
    try {
      await window.electronAPI.clearDeployProfileHistory();
      setHistoryList([]);
    } catch (err: any) {
      showToast(`Não foi possível limpar o histórico: ${err?.message || err}`, 'error');
    }
  };

  return {
    isProfileModalOpen,
    editingProfile,
    openProfileEditor,
    closeProfileEditor,
    isBundlesModalOpen,
    setIsBundlesModalOpen,
    isHistoryModalOpen,
    setIsHistoryModalOpen,
    isQueueModalOpen,
    setIsQueueModalOpen,
    isChainModalOpen,
    setIsChainModalOpen,
    historyList,
    handleOpenHistory,
    handleClearHistory
  };
}

export type DeployModalsState = ReturnType<typeof useDeployModals>;
