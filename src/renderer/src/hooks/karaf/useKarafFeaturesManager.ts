import React, { useState, useEffect, useMemo } from 'react';
import type { KarafFeatureInfo, KarafFeatureRepoInfo } from '../../../../shared/types';
import { apiBridge } from '../../services/apiBridge';
import { filterFeatures, filterFeatureRepos } from '../../utils/karafFeaturesUtils';
import { isFeatureInstalled } from '../../utils/karafFeaturesModalUtils';
import { requestConfirm } from '../../components/ui/confirmService';

export type KarafFeaturesManagerTab = 'installed' | 'features' | 'repos';
export type KarafFeatureFilterMode = 'all' | 'winthor';
export type KarafFeaturesFeedback = { type: 'success' | 'error'; text: string } | null;

/** Abas Catálogo e Repositórios. `onBundlesChanged` avisa a tela de origem depois de instalar ou desinstalar. */
export function useKarafFeaturesManager(isOpen: boolean, onBundlesChanged?: () => Promise<void> | void) {
  const [activeTab, setActiveTab] = useState<KarafFeaturesManagerTab>('installed');
  const [features, setFeatures] = useState<KarafFeatureInfo[]>([]);
  const [repos, setRepos] = useState<KarafFeatureRepoInfo[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [hasLoaded, setHasLoaded] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [uninstallTarget, setUninstallTarget] = useState<KarafFeatureInfo | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [featureFilterMode, setFeatureFilterMode] = useState<KarafFeatureFilterMode>('winthor');
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<KarafFeaturesFeedback>(null);

  // Formulário para adicionar repositório
  const [isAddRepoOpen, setIsAddRepoOpen] = useState<boolean>(false);
  const [newRepoUrl, setNewRepoUrl] = useState<string>('');

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [featList, repoList] = await Promise.all([
        apiBridge.listAllKarafFeatures ? apiBridge.listAllKarafFeatures(false) : apiBridge.listKarafFeatures(),
        apiBridge.listKarafFeatureRepos()
      ]);
      setFeatures(featList || []);
      setRepos(repoList || []);
      setHasLoaded(true);
      setLoadError(null);
    } catch (err: any) {
      setLoadError(err?.message || String(err));
    } finally {
      setIsLoading(false);
    }
  };

  // O catálogo e os repositórios só são consultados quando uma dessas abas é aberta (cada consulta é um comando SSH)
  const needsCatalog = isOpen && activeTab !== 'installed';
  useEffect(() => {
    if (needsCatalog) {
      setFeedback(null);
      void loadData();
    }
  }, [needsCatalog]);

  const filteredFeatures = useMemo(() => {
    return filterFeatures(features, { search: searchQuery, filterMode: featureFilterMode });
  }, [features, searchQuery, featureFilterMode]);

  const filteredRepos = useMemo(() => {
    return filterFeatureRepos(repos, searchQuery);
  }, [repos, searchQuery]);

  const runFeatureAction = async (feat: KarafFeatureInfo, action: 'install' | 'uninstall') => {
    const verb = action === 'install' ? 'instalar' : 'desinstalar';
    setActionInProgress(`feat_${feat.name}`);
    setFeedback(null);
    try {
      const res =
        action === 'install'
          ? await apiBridge.installKarafFeature(feat.name, feat.version)
          : await apiBridge.uninstallKarafFeature(feat.name, feat.version);
      if (res.success) {
        setFeedback({ type: 'success', text: `Feature "${feat.name}" ${action === 'install' ? 'instalada' : 'desinstalada'}.` });
        await loadData();
        await onBundlesChanged?.();
      } else {
        setFeedback({ type: 'error', text: `Não foi possível ${verb} "${feat.name}": ${res.output}` });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: `Não foi possível ${verb} "${feat.name}": ${err?.message || err}` });
    } finally {
      setActionInProgress(null);
    }
  };

  /** Instalar vai direto; desinstalar abre a mesma confirmação da aba Instaladas. */
  const handleToggleInstallFeature = (feat: KarafFeatureInfo) => {
    if (isFeatureInstalled(feat)) setUninstallTarget(feat);
    else void runFeatureAction(feat, 'install');
  };

  const confirmUninstall = async () => {
    if (!uninstallTarget) return;
    await runFeatureAction(uninstallTarget, 'uninstall');
    // Fecha também na falha: o motivo aparece na faixa da tela, que ficaria atrás da confirmação.
    setUninstallTarget(null);
  };

  const handleRefreshRepo = async (repoNameOrUrl?: string) => {
    const actionKey = `refresh_${repoNameOrUrl || 'all'}`;
    setActionInProgress(actionKey);
    setFeedback(null);
    try {
      const res = await apiBridge.refreshKarafFeatureRepo(repoNameOrUrl);
      if (res.success) {
        setFeedback({
          type: 'success',
          text: repoNameOrUrl ? `Repositório "${repoNameOrUrl}" atualizado.` : 'Todos os repositórios atualizados.'
        });
        await loadData();
      } else {
        setFeedback({ type: 'error', text: `Erro ao atualizar repositório: ${res.output}` });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: `Falha na requisição: ${err?.message || err}` });
    } finally {
      setActionInProgress(null);
    }
  };

  const handleRemoveRepo = async (repo: KarafFeatureRepoInfo) => {
    const confirmed = await requestConfirm({
      title: 'Remover repositório?',
      message: `As features de "${repo.name}" saem do catálogo do Karaf. As já instaladas continuam.`,
      confirmLabel: 'Remover',
      tone: 'warning'
    });
    if (!confirmed) return;

    const actionKey = `remove_${repo.name}`;
    setActionInProgress(actionKey);
    setFeedback(null);
    try {
      const res = await apiBridge.removeKarafFeatureRepo(repo.name || repo.url);
      if (res.success) {
        setFeedback({ type: 'success', text: `Repositório "${repo.name}" removido com sucesso.` });
        await loadData();
      } else {
        setFeedback({ type: 'error', text: `Erro ao remover repositório: ${res.output}` });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: `Falha ao remover repositório: ${err?.message || err}` });
    } finally {
      setActionInProgress(null);
    }
  };

  const handleAddRepo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRepoUrl.trim()) return;

    setActionInProgress('add_repo');
    setFeedback(null);
    try {
      const res = await apiBridge.addKarafFeatureRepo(newRepoUrl.trim());
      if (res.success) {
        setFeedback({ type: 'success', text: 'Repositório de features adicionado com sucesso!' });
        setNewRepoUrl('');
        setIsAddRepoOpen(false);
        await loadData();
      } else {
        setFeedback({ type: 'error', text: `Erro ao registrar repositório: ${res.output}` });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: `Falha ao adicionar repositório: ${err?.message || err}` });
    } finally {
      setActionInProgress(null);
    }
  };

  return {
    activeTab,
    setActiveTab,
    features,
    repos,
    isLoading,
    hasLoaded,
    loadError,
    uninstallTarget,
    setUninstallTarget,
    confirmUninstall,
    searchQuery,
    setSearchQuery,
    featureFilterMode,
    setFeatureFilterMode,
    actionInProgress,
    feedback,
    setFeedback,
    isAddRepoOpen,
    setIsAddRepoOpen,
    newRepoUrl,
    setNewRepoUrl,
    filteredFeatures,
    filteredRepos,
    loadData,
    handleToggleInstallFeature,
    handleRefreshRepo,
    handleRemoveRepo,
    handleAddRepo
  };
}
