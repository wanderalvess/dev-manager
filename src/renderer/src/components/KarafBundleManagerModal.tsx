import React, { useState, useMemo, useRef } from 'react';
import { GitProjectInfo, KarafBundleInfo } from '../../../shared/types';
import { buildWatchCommand } from '../utils/karafWatchCommand';
import { bundleLogFilter } from '../utils/karafBundleLogFilter';
import { useKarafConsole } from '../hooks/karafConsole/KarafConsoleContext';
import { showToast } from './ToastHost';
import {
  computeBundleStats,
  computeScopeCounts,
  filterBundles,
  ScopeFilter,
  StatusFilter
} from '../utils/karafBundleUtils';
import { useKarafBundleData } from '../hooks/karaf/useKarafBundleData';
import { useKarafDebugPort } from '../hooks/karaf/useKarafDebugPort';
import { useKarafBundleActions } from '../hooks/karaf/useKarafBundleActions';
import { useKarafBundleSubmodals } from '../hooks/karaf/useKarafBundleSubmodals';
import { useKarafBundleShortcuts } from '../hooks/karaf/useKarafBundleShortcuts';
import { KarafBundleHeader } from './karaf/KarafBundleHeader';
import { KarafBundleScopeBar } from './karaf/KarafBundleScopeBar';
import { KarafBundleTable } from './karaf/KarafBundleTable';
import { KarafBundleErrorBanner } from './karaf/KarafBundleErrorBanner';
import { KarafBundleSubmodals } from './karaf/KarafBundleSubmodals';
import { Modal } from './ui/Modal';

interface KarafBundleManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  projects?: GitProjectInfo[];
}

export const KarafBundleManagerModal: React.FC<KarafBundleManagerModalProps> = ({
  isOpen,
  onClose,
  projects = []
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('ALL');
  const searchRef = useRef<HTMLInputElement>(null);

  const { requestConsole } = useKarafConsole();
  const data = useKarafBundleData(isOpen);
  const { bundles, fetchBundles } = data;
  const debugPort = useKarafDebugPort(isOpen);
  const submodals = useKarafBundleSubmodals();

  const stats = useMemo(() => computeBundleStats(bundles), [bundles]);
  const scopeCounts = useMemo(() => computeScopeCounts(bundles, projects), [bundles, projects]);
  const filteredBundles = useMemo(
    () => filterBundles(bundles, { search, statusFilter, scopeFilter }, projects),
    [bundles, search, statusFilter, scopeFilter, projects]
  );

  const actions = useKarafBundleActions({
    bundles,
    filteredBundles,
    scopeFilter,
    projects,
    fetchBundles,
    setActionError: data.setActionError
  });

  const hasOpenSubmodal = Boolean(
    submodals.uninstallTarget ||
    submodals.reinstallTarget ||
    submodals.detailsTarget ||
    submodals.isInstallModalOpen ||
    submodals.isFeaturesModalOpen ||
    submodals.isSnapshotModalOpen ||
    submodals.isDeployHistoryModalOpen ||
    submodals.isLogModalOpen ||
    actions.inlineDiagBundle
  );
  useKarafBundleShortcuts(isOpen, onClose, searchRef, hasOpenSubmodal);

  // O modal cobre a tela e o dock fica atrás dele: fecha o gerenciador (o estado dele é mantido) e mostra o console.
  const handleOpenBundleLog = (bundle: KarafBundleInfo) => {
    requestConsole({ filter: bundleLogFilter(bundle), tail: true });
    onClose();
  };

  const handleWatchBundle = async (bundle: KarafBundleInfo) => {
    const cmd = buildWatchCommand('start', bundle.id);
    if (!cmd) return;
    try {
      await window.electronAPI?.execKarafDiagnostic(cmd);
      showToast(`bundle:watch ativo no bundle ${bundle.id}. Pare em Console Karaf > Parar watch.`, 'success');
    } catch (err: any) {
      showToast(`Falha ao monitorar o bundle: ${err?.message || err}`, 'error');
    }
  };

  if (!isOpen) return null;

  return (
    <Modal
      open
      onClose={onClose}
      bare
      panelClassName="bg-card border border-border/80 rounded-xl shadow-lg w-full max-w-[97vw] 2xl:max-w-[1720px] h-[94vh] flex flex-col overflow-hidden animate-fade-in"
      closeOnBackdrop={false}
      closeOnEscape={false}
      ariaLabel="Bundles OSGi"
    >
      {/* Cabeçalho */}
      <KarafBundleHeader
        karafStatus={data.karafStatus}
        debugPort={debugPort}
        stats={stats}
        snapshotsCount={submodals.snapshots.length}
        isLoading={data.isLoading}
        isStartingKaraf={data.isStartingKaraf}
        isStoppingKaraf={data.isStoppingKaraf}
        onStartKaraf={data.handleStartKaraf}
        onStartKarafInWindow={data.handleStartKarafInWindow}
        onStopKaraf={data.handleStopKaraf}
        onExportBundles={actions.handleExportBundles}
        onOpenLog={() => submodals.setIsLogModalOpen(true)}
        onOpenSnapshots={() => submodals.setIsSnapshotModalOpen(true)}
        onOpenFeatures={() => submodals.setIsFeaturesModalOpen(true)}
        onOpenDeployHistory={() => submodals.setIsDeployHistoryModalOpen(true)}
        onOpenInstall={() => submodals.handleOpenInstall()}
        onRefresh={() => fetchBundles()}
        onClose={onClose}
      />

      {data.actionError && (
        <KarafBundleErrorBanner message={data.actionError} onDismiss={() => data.setActionError(null)} />
      )}
      {data.connectionError && (
        <KarafBundleErrorBanner message={data.connectionError} onDismiss={data.dismissConnectionError} />
      )}

      {/* Barra de Escopos Inteligentes (Smart Scope Tabs) */}
      <KarafBundleScopeBar
        scopeFilter={scopeFilter}
        onScopeFilterChange={setScopeFilter}
        scopeCounts={scopeCounts}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
      />

      {/* Tabela de Bundles e Ações em Lote */}
      <KarafBundleTable
        bundles={bundles}
        filteredBundles={filteredBundles}
        projects={projects}
        search={search}
        onSearchChange={setSearch}
        searchRef={searchRef}
        selectedBundleIds={actions.selectedBundleIds}
        hiddenSelectedCount={actions.hiddenSelectedCount}
        onToggleSelectBundle={actions.handleToggleSelectBundle}
        onSelectAllVisible={actions.handleSelectAllVisible}
        onClearSelection={actions.handleClearSelection}
        karafStatus={data.karafStatus}
        isLoading={data.isLoading}
        actionLoading={actions.actionLoading}
        rebuildingBundleId={actions.rebuildingBundleId}
        isBatchActionLoading={actions.isBatchActionLoading}
        onStartKaraf={data.handleStartKaraf}
        onFetchBundles={() => void fetchBundles()}
        onOneClickRebuild={actions.handleOneClickRebuild}
        onBasicAction={actions.handleBasicAction}
        onOpenInlineDiag={actions.handleOpenInlineDiag}
        onOpenReinstall={(b) => submodals.setReinstallTarget(b)}
        onOpenInstall={(b) => submodals.handleOpenInstall(b)}
        onOpenDetails={(b) => submodals.setDetailsTarget(b)}
        onOpenUninstall={(b) => submodals.setUninstallTarget(b)}
        onOpenBundleLog={handleOpenBundleLog}
        onWatchBundle={handleWatchBundle}
        onBatchAction={actions.handleBatchAction}
      />

    {/* Sub-modais desacoplados */}
    <KarafBundleSubmodals
      submodals={submodals}
      bundles={bundles}
      projects={projects}
      inlineDiagBundle={actions.inlineDiagBundle}
      isLoadingInlineDiag={actions.isLoadingInlineDiag}
      onCloseInlineDiag={() => actions.setInlineDiagBundle(null)}
      onFetchBundles={() => fetchBundles()}
    />
    </Modal>
  );
};
