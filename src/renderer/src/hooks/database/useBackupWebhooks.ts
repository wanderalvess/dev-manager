import React, { useCallback, useState } from 'react';
import type { AppSettings, BackupWebhookConfig } from '../../../../shared/types';
import { normalizeWebhook, upsertWebhook } from '../../utils/backupModalUtils';
import { requestConfirm } from '../../components/ui/confirmService';
import { saveSettingsOrWarn } from '../../utils/saveSettingsOrWarn';

interface UseBackupWebhooksParams {
  onSettingsUpdate?: (updater: (prev: AppSettings | null) => AppSettings | null) => void;
}

/** CRUD e teste dos webhooks de notificação de backup. */
export function useBackupWebhooks({ onSettingsUpdate }: UseBackupWebhooksParams) {
  const [backupWebhooks, setBackupWebhooks] = useState<BackupWebhookConfig[]>([]);
  const [editingWebhook, setEditingWebhook] = useState<Partial<BackupWebhookConfig> | null>(null);
  const [isTestingWebhookId, setIsTestingWebhookId] = useState<string | null>(null);
  const [webhookTestResults, setWebhookTestResults] = useState<Record<string, { success: boolean; message: string }>>({});

  /** A lista só muda depois de gravada; em falha avisa e devolve `false`. */
  const persistWebhooks = async (updated: BackupWebhookConfig[], failure: string): Promise<boolean> => {
    if (!(await saveSettingsOrWarn({ backupWebhooks: updated }, failure))) return false;
    setBackupWebhooks(updated);
    onSettingsUpdate?.((prev) => (prev ? { ...prev, backupWebhooks: updated } : prev));
    return true;
  };

  const loadWebhooks = useCallback((webhooks: BackupWebhookConfig[]) => setBackupWebhooks(webhooks), []);

  const handleSaveWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWebhook?.name || !editingWebhook?.endpointUrl) return;

    const webhookToSave = normalizeWebhook(editingWebhook, Date.now());
    const updated = upsertWebhook(backupWebhooks, webhookToSave, Boolean(editingWebhook.id));

    if (await persistWebhooks(updated, 'O webhook não foi salvo.')) setEditingWebhook(null);
  };

  const handleDeleteWebhook = async (id: string) => {
    const target = backupWebhooks.find((w) => w.id === id);
    const confirmed = await requestConfirm({
      title: 'Excluir webhook?',
      message: `Excluir o webhook "${target?.name || id}"? Ele para de receber os avisos de backup.`,
      confirmLabel: 'Excluir',
      tone: 'danger'
    });
    if (!confirmed) return;

    const updated = backupWebhooks.filter((w) => w.id !== id);
    if (!(await persistWebhooks(updated, 'O webhook não foi excluído.'))) return;
    if (editingWebhook?.id === id) setEditingWebhook(null);
  };

  const handleToggleWebhookEnabled = async (webhook: BackupWebhookConfig, enabled: boolean) => {
    const updated = backupWebhooks.map((w) => (w.id === webhook.id ? { ...w, enabled } : w));
    await persistWebhooks(updated, `O webhook "${webhook.name}" não foi ${enabled ? 'ligado' : 'desligado'}.`);
  };

  const handleTestWebhook = async (webhook: BackupWebhookConfig) => {
    if (!window.electronAPI?.testBackupWebhook) return;
    setIsTestingWebhookId(webhook.id);
    try {
      const res = await window.electronAPI.testBackupWebhook(webhook);
      setWebhookTestResults((prev) => ({ ...prev, [webhook.id]: res }));
    } catch (err: any) {
      setWebhookTestResults((prev) => ({
        ...prev,
        [webhook.id]: { success: false, message: err?.message || 'Falha ao testar webhook.' }
      }));
    } finally {
      setIsTestingWebhookId(null);
    }
  };

  return {
    backupWebhooks,
    editingWebhook,
    setEditingWebhook,
    isTestingWebhookId,
    webhookTestResults,
    loadWebhooks,
    handleSaveWebhook,
    handleDeleteWebhook,
    handleToggleWebhookEnabled,
    handleTestWebhook
  };
}
