import React from 'react';
import type { useKarafInstalledFeatures } from '../../../hooks/karaf/useKarafInstalledFeatures';
import { KarafFeaturesToolbar } from './KarafFeaturesToolbar';
import { KarafFeaturesInstallDrawer } from './KarafFeaturesInstallDrawer';
import { KarafFeaturesTable } from './KarafFeaturesTable';
import { KarafFeaturesLogDrawer } from './KarafFeaturesLogDrawer';
import { KarafFeatureUninstallModal } from './KarafFeatureUninstallModal';

interface KarafFeaturesInstalledTabProps {
  installed: ReturnType<typeof useKarafInstalledFeatures>;
}

/** Aba "Instaladas": tabela de `feature:list -i`, instalação manual por nome e desinstalação. */
export const KarafFeaturesInstalledTab: React.FC<KarafFeaturesInstalledTabProps> = ({ installed: s }) => (
  <>
    <KarafFeaturesToolbar
      searchQuery={s.searchQuery}
      onSearchChange={s.setSearchQuery}
      scopeFilter={s.scopeFilter}
      onScopeFilterChange={s.setScopeFilter}
      isInstallDrawerOpen={s.isInstallDrawerOpen}
      onToggleInstallDrawer={s.toggleInstallDrawer}
      hasLoaded={s.hasLoaded}
      totalCount={s.features.length}
      winthorCount={s.winthorCount}
      systemCount={s.systemCount}
      filteredCount={s.filteredFeatures.length}
    />

    <KarafFeaturesInstallDrawer
      isOpen={s.isInstallDrawerOpen}
      onClose={s.closeInstallDrawer}
      onInstall={s.installFeature}
      isInstalling={s.actionInProgress === 'installing'}
    />

    <div className="flex-1 overflow-y-auto">
      <KarafFeaturesTable
        features={s.filteredFeatures}
        isLoading={s.isLoading}
        loadError={s.loadError}
        onRetry={() => void s.fetchFeatures()}
        searchQuery={s.searchQuery}
        actionInProgress={s.actionInProgress}
        onRequestUninstall={s.setUninstallTarget}
      />
    </div>

    <KarafFeaturesLogDrawer logs={s.executionLogs} onClear={s.clearLogs} />

    <KarafFeatureUninstallModal
      feature={s.uninstallTarget}
      onClose={() => s.setUninstallTarget(null)}
      onConfirm={s.confirmUninstall}
      isProcessing={s.actionInProgress === s.uninstallTarget?.name}
    />
  </>
);
