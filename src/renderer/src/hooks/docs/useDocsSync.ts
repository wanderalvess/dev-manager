import { useEffect, useState } from 'react';
import type {
  DocSyncProgress,
  DocSyncResult,
  DocSyncTargetConfig
} from '../../../../shared/types';
import { showToast } from '../../components/ToastHost';
import { requestConfirm } from '../../components/ui/confirmService';
import { ipcErrorText } from '../../utils/ipcErrorText';

interface UseDocsSyncParams {
  syncTargets: DocSyncTargetConfig[];
  setSyncTargets: (targets: DocSyncTargetConfig[]) => void;
  /** Recarrega as configurações para refletir os timestamps de último envio. */
  reloadSettings: () => Promise<void>;
}

/** Estado e ações da sincronização de documentação com destinos de API externos. */
export function useDocsSync({ syncTargets, setSyncTargets, reloadSettings }: UseDocsSyncParams) {
  const [showSyncModal, setShowSyncModal] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncProgress, setSyncProgress] = useState<DocSyncProgress | null>(null);
  const [syncResults, setSyncResults] = useState<DocSyncResult[] | null>(null);
  const [editingTarget, setEditingTarget] = useState<Partial<DocSyncTargetConfig> | null>(null);

  useEffect(() => {
    const unsubSync = window.electronAPI?.onDocSyncProgress?.(setSyncProgress);
    return () => {
      unsubSync?.();
    };
  }, []);

  const closeSyncModal = () => {
    setShowSyncModal(false);
    setEditingTarget(null);
    setSyncResults(null);
  };

  /** Só muda a tela depois de gravar: uma falha não pode parecer que foi salva. */
  const saveTargets = async (updated: DocSyncTargetConfig[]): Promise<boolean> => {
    try {
      await window.electronAPI?.saveSettings({ docSyncTargets: updated });
      setSyncTargets(updated);
      return true;
    } catch (err) {
      showToast(`Não foi possível salvar os destinos: ${ipcErrorText(err)}`, 'error');
      return false;
    }
  };

  const handleSaveTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTarget?.name || !editingTarget?.endpointUrl) return;

    const targetToSave: DocSyncTargetConfig = {
      id: editingTarget.id || `sync_${Date.now()}`,
      name: editingTarget.name.trim(),
      endpointUrl: editingTarget.endpointUrl.trim(),
      method: editingTarget.method || 'PUT',
      authHeader: editingTarget.authHeader?.trim() || 'X-Api-Key',
      authValue: editingTarget.authValue?.trim() || '',
      batchSize: Number(editingTarget.batchSize) || 50,
      syncMode: editingTarget.syncMode || 'all',
      enabled: editingTarget.enabled !== undefined ? editingTarget.enabled : true,
      lastSyncedAt: editingTarget.lastSyncedAt
    };

    const updated = editingTarget.id
      ? syncTargets.map((t) => (t.id === editingTarget.id ? targetToSave : t))
      : [...syncTargets, targetToSave];

    if (await saveTargets(updated)) setEditingTarget(null);
  };

  const handleDeleteTarget = async (id: string) => {
    const target = syncTargets.find((t) => t.id === id);
    if (!target) return;
    const confirmed = await requestConfirm({
      title: `Remover ${target.name}?`,
      message: 'O Hub deixa de enviar documentos para este destino, e a chave de acesso salva é apagada. O que já foi enviado continua lá.',
      confirmLabel: 'Remover',
      tone: 'danger'
    });
    if (!confirmed) return;
    const updated = syncTargets.filter((t) => t.id !== id);
    if ((await saveTargets(updated)) && editingTarget?.id === id) setEditingTarget(null);
  };

  const handleToggleTargetEnabled = async (target: DocSyncTargetConfig, enabled: boolean) => {
    const updated = syncTargets.map((t) => (t.id === target.id ? { ...t, enabled } : t));
    await saveTargets(updated);
  };

  const handleSyncNow = async (targetId?: string) => {
    if (!window.electronAPI) return;
    setIsSyncing(true);
    setSyncProgress(null);
    setSyncResults(null);
    try {
      const res = await window.electronAPI.syncDocs(targetId);
      setSyncResults(res);
      await reloadSettings();
    } catch (err) {
      setSyncResults([
        {
          success: false,
          targetId: targetId || 'error',
          targetName: syncTargets.find((t) => t.id === targetId)?.name ?? 'Envio não concluído',
          totalChunksSent: 0,
          totalBatches: 0,
          error: ipcErrorText(err)
        }
      ]);
    } finally {
      setIsSyncing(false);
    }
  };

  return {
    showSyncModal,
    setShowSyncModal,
    closeSyncModal,
    isSyncing,
    syncProgress,
    syncResults,
    editingTarget,
    setEditingTarget,
    handleSaveTarget,
    handleDeleteTarget,
    handleToggleTargetEnabled,
    handleSyncNow
  };
}
