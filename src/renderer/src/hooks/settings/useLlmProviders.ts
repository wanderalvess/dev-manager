import { useState } from 'react';
import type { AppSettings, LlmProviderConfig, LlmTestResult } from '../../../../shared/types';
import { showToast } from '../../components/ToastHost';
import { requestConfirm } from '../../components/ui/confirmService';
import { applyTemplateToDraft, findActiveLlmProvider, keepsSavedKey, nextLlmProvider } from '../../utils/aiTabUtils';
import { upsertById } from '../../utils/settingsListEditors';
import type { SetSettings } from './settingsHookTypes';

const SAVE_REMINDER = 'Falta clicar em Salvar alterações no rodapé.';

/** Motores de IA: formulário de edição, qual está em uso, quais estão disponíveis e teste de conexão. */
export function useLlmProviders(settings: AppSettings, setSettings: SetSettings) {
  const [editingLlmProvider, setEditingLlmProvider] = useState<Partial<LlmProviderConfig> | null>(null);
  const [isTestingLlmId, setIsTestingLlmId] = useState<string | null>(null);
  const [llmTestResults, setLlmTestResults] = useState<Record<string, LlmTestResult>>({});
  const [showLlmFormKey, setShowLlmFormKey] = useState(false);

  const providers = settings.llmProviders || [];
  const isInUse = (id: string) => findActiveLlmProvider(providers, settings.activeLlmProviderId)?.id === id;

  const handleApplyLlmTemplate = (template: Omit<LlmProviderConfig, 'id'>) => {
    setEditingLlmProvider(applyTemplateToDraft(editingLlmProvider, template, `llm-${Date.now()}`));
  };

  const handleSaveLlmProvider = () => {
    if (!editingLlmProvider) return;
    const id = editingLlmProvider.id || `llm-${Date.now()}`;
    const provider: LlmProviderConfig = {
      id,
      name: editingLlmProvider.name?.trim() || 'Motor personalizado',
      provider: editingLlmProvider.provider || 'openai',
      apiKey: editingLlmProvider.apiKey?.trim() || '',
      hasApiKey: keepsSavedKey(editingLlmProvider, providers),
      baseUrl: editingLlmProvider.baseUrl?.trim() || undefined,
      model: editingLlmProvider.model?.trim() || 'gpt-4o-mini',
      systemPrompt: editingLlmProvider.systemPrompt,
      temperature: editingLlmProvider.temperature ?? 0.7,
      maxTokens: editingLlmProvider.maxTokens ?? 2048,
      timeoutMs: editingLlmProvider.timeoutMs ?? 30000,
      enabled: editingLlmProvider.enabled ?? true,
      isDefault: editingLlmProvider.isDefault ?? false,
      dailyTokenLimit: editingLlmProvider.dailyTokenLimit,
      monthlyTokenLimit: editingLlmProvider.monthlyTokenLimit,
      priceInPerMillion: editingLlmProvider.priceInPerMillion,
      priceOutPerMillion: editingLlmProvider.priceOutPerMillion
    };

    setSettings((prev) => ({
      ...prev,
      llmProviders: upsertById(prev.llmProviders, provider),
      activeLlmProviderId: prev.activeLlmProviderId || id
    }));
    setEditingLlmProvider(null);
    showToast(`Motor "${provider.name}" pronto. ${SAVE_REMINDER}`, 'info');
  };

  const handleDeleteLlmProvider = async (id: string) => {
    const provider = providers.find((p) => p.id === id);
    if (!provider) return;
    const next = isInUse(id) ? nextLlmProvider(providers, id) : undefined;
    const consequence = !isInUse(id) ? '' : next ? ` "${next.name}" passa a ser o motor em uso.` : ' O Hub fica sem motor de IA em uso.';
    const confirmed = await requestConfirm({
      title: `Remover o motor "${provider.name}"?`,
      message: `A chave dele vai junto.${consequence} Só vale depois de clicar em Salvar alterações.`,
      confirmLabel: 'Remover',
      tone: 'danger'
    });
    if (!confirmed) return;
    setSettings((prev) => ({
      ...prev,
      llmProviders: (prev.llmProviders || []).filter((p) => p.id !== id),
      activeLlmProviderId: prev.activeLlmProviderId === id ? (nextLlmProvider(prev.llmProviders, id)?.id ?? '') : prev.activeLlmProviderId
    }));
    setEditingLlmProvider((current) => (current?.id === id ? null : current));
  };

  const handleToggleLlmProvider = (id: string, enabled: boolean) => {
    const next = nextLlmProvider(providers, id);
    const leavingUse = !enabled && isInUse(id);
    if (leavingUse && !next) {
      showToast('Este é o único motor disponível. Deixe outro disponível antes, ou remova este.', 'info');
      return;
    }
    setSettings((prev) => ({
      ...prev,
      llmProviders: (prev.llmProviders || []).map((p) => (p.id === id ? { ...p, enabled } : p)),
      ...(leavingUse && next && { activeLlmProviderId: next.id })
    }));
    if (leavingUse && next) showToast(`"${next.name}" passa a ser o motor em uso. ${SAVE_REMINDER}`, 'info');
  };

  const handleSetActiveLlmProvider = (id: string) => {
    setSettings((prev) => ({
      ...prev,
      llmProviders: (prev.llmProviders || []).map((p) => (p.id === id && !p.enabled ? { ...p, enabled: true } : p)),
      activeLlmProviderId: id
    }));
  };

  const handleTestLlmConnection = async (provider: LlmProviderConfig) => {
    setIsTestingLlmId(provider.id);
    try {
      const tester = window.electronAPI?.testLlmConnection;
      if (!tester) throw new Error('API não disponível no ambiente atual.');
      const result = await tester(provider);
      setLlmTestResults((prev) => ({ ...prev, [provider.id]: result }));
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      setLlmTestResults((prev) => ({ ...prev, [provider.id]: { success: false, message: message || 'Falha ao testar conexão' } }));
    } finally {
      setIsTestingLlmId(null);
    }
  };

  return {
    editingLlmProvider,
    setEditingLlmProvider,
    isTestingLlmId,
    llmTestResults,
    showLlmFormKey,
    setShowLlmFormKey,
    handleApplyLlmTemplate,
    handleSaveLlmProvider,
    handleDeleteLlmProvider,
    handleToggleLlmProvider,
    handleSetActiveLlmProvider,
    handleTestLlmConnection
  };
}
