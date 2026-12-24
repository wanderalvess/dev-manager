import React from 'react';
import { useKarafFeaturesManager } from '../../../hooks/karaf/useKarafFeaturesManager';
import { useKarafInstalledFeatures } from '../../../hooks/karaf/useKarafInstalledFeatures';
import { KarafFeaturesManagerHeader } from '../features/KarafFeaturesManagerHeader';
import { KarafFeaturesManagerFeedback } from '../features/KarafFeaturesManagerFeedback';
import { KarafFeaturesManagerFilterBar } from '../features/KarafFeaturesManagerFilterBar';
import { KarafFeaturesManagerAddRepoForm } from '../features/KarafFeaturesManagerAddRepoForm';
import { KarafFeaturesManagerFeatureList } from '../features/KarafFeaturesManagerFeatureList';
import { KarafFeaturesManagerRepoList } from '../features/KarafFeaturesManagerRepoList';
import { KarafFeaturesInstalledTab } from '../features/KarafFeaturesInstalledTab';
import { KarafFeatureUninstallModal } from '../features/KarafFeatureUninstallModal';
import { LoadState } from '../../ui/LoadState';
import { Modal } from '../../ui/Modal';

interface KarafFeaturesModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Chamado depois de instalar/desinstalar uma feature, para a tela de origem recarregar seus bundles */
  onBundlesChanged?: () => Promise<void> | void;
}

const noopChanged = () => {};

/** Features e repositórios Maven do Karaf: abas Instaladas, Catálogo e Repositórios. */
export const KarafFeaturesModal: React.FC<KarafFeaturesModalProps> = ({ isOpen, onClose, onBundlesChanged }) => {
  const m = useKarafFeaturesManager(isOpen, onBundlesChanged);
  const installed = useKarafInstalledFeatures(isOpen && m.activeTab === 'installed', onBundlesChanged ?? noopChanged);

  if (!isOpen) return null;

  const isInstalledTab = m.activeTab === 'installed';
  const showLists = !m.isLoading && !m.loadError;

  return (
    <Modal
      open
      onClose={onClose}
      bare
      panelClassName="relative w-full max-w-5xl bg-card border border-border rounded-xl shadow-lg overflow-hidden flex flex-col max-h-[90vh]"
      closeOnBackdrop={false}
      closeOnEscape={!installed.uninstallTarget && !m.uninstallTarget}
      ariaLabel="Features do Karaf"
    >
      <KarafFeaturesManagerHeader
        activeTab={m.activeTab}
        installedCount={installed.hasLoaded ? installed.features.length : null}
        featuresCount={m.hasLoaded ? m.features.length : null}
        reposCount={m.hasLoaded ? m.repos.length : null}
        isLoading={isInstalledTab ? installed.isLoading : m.isLoading}
        onReload={isInstalledTab ? installed.fetchFeatures : m.loadData}
        onClose={onClose}
        onChangeTab={(tab) => {
          m.setActiveTab(tab);
          m.setSearchQuery('');
        }}
      />

      {isInstalledTab ? (
        <KarafFeaturesInstalledTab installed={installed} />
      ) : (
        <>
          {m.feedback && (
            <KarafFeaturesManagerFeedback feedback={m.feedback} onDismiss={() => m.setFeedback(null)} />
          )}

          <KarafFeaturesManagerFilterBar
            activeTab={m.activeTab}
            searchQuery={m.searchQuery}
            onSearchChange={m.setSearchQuery}
            featureFilterMode={m.featureFilterMode}
            onFilterModeChange={m.setFeatureFilterMode}
            actionInProgress={m.actionInProgress}
            onRefreshAll={() => m.handleRefreshRepo()}
            onToggleAddRepo={() => m.setIsAddRepoOpen((prev) => !prev)}
          />

          {m.activeTab === 'repos' && m.isAddRepoOpen && (
            <KarafFeaturesManagerAddRepoForm
              newRepoUrl={m.newRepoUrl}
              onUrlChange={m.setNewRepoUrl}
              isSubmitting={m.actionInProgress === 'add_repo'}
              onSubmit={m.handleAddRepo}
              onClose={() => m.setIsAddRepoOpen(false)}
            />
          )}

          <div className="flex-1 overflow-y-auto p-3.5 space-y-2">
            {(m.isLoading || m.loadError) && (
              <LoadState
                loading={m.isLoading}
                loadingLabel="Lendo as features do Karaf…"
                error={m.loadError}
                errorTitle="Não foi possível ler o Karaf"
                onRetry={() => void m.loadData()}
              />
            )}

            {showLists && m.activeTab === 'features' && (
              <KarafFeaturesManagerFeatureList
                features={m.filteredFeatures}
                actionInProgress={m.actionInProgress}
                onToggleInstall={m.handleToggleInstallFeature}
              />
            )}

            {showLists && m.activeTab === 'repos' && (
              <KarafFeaturesManagerRepoList
                repos={m.filteredRepos}
                actionInProgress={m.actionInProgress}
                onRefresh={m.handleRefreshRepo}
                onRemove={m.handleRemoveRepo}
              />
            )}
          </div>

          <KarafFeatureUninstallModal
            feature={m.uninstallTarget}
            onClose={() => m.setUninstallTarget(null)}
            onConfirm={m.confirmUninstall}
            isProcessing={m.actionInProgress === `feat_${m.uninstallTarget?.name}`}
          />
        </>
      )}
    </Modal>
  );
};
