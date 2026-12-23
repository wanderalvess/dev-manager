import React, { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { Routine801Header } from './routine801/Routine801Header';
import { Routine801ConfigPanel } from './routine801/Routine801ConfigPanel';
import { Routine801Toolbar } from './routine801/Routine801Toolbar';
import { Routine801Table } from './routine801/Routine801Table';
import { Routine801Inspector } from './routine801/Routine801Inspector';
import { Routine801BatchBar } from './routine801/Routine801BatchBar';
import { Routine801Console } from './routine801/Routine801Console';
import { Routine801Footer } from './routine801/Routine801Footer';
import { Routine801DirectInstallModal } from './routine801/Routine801DirectInstallModal';
import { useRoutine801Catalog } from '../hooks/routine801/useRoutine801Catalog';
import { useRoutine801Console } from '../hooks/routine801/useRoutine801Console';
import { useRoutine801Filters } from '../hooks/routine801/useRoutine801Filters';
import { useRoutine801Selection } from '../hooks/routine801/useRoutine801Selection';
import { useRoutine801Inspector } from '../hooks/routine801/useRoutine801Inspector';
import { useRoutine801Execution } from '../hooks/routine801/useRoutine801Execution';
import { useRoutine801Shortcuts } from '../hooks/routine801/useRoutine801Shortcuts';
import type { Routine801Tab } from '../utils/routine801ModalUtils';
import { Modal } from './ui/Modal';

interface Routine801CatalogModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Abre para um WTA certo, sem usar o servidor nem o Karaf das Configurações, que podem ser de outro ambiente */
  target?: { serverUrl: string; search: string };
}

export const Routine801CatalogModal: React.FC<Routine801CatalogModalProps> = ({ isOpen, onClose, target }) => {
  // Abas principais: 'updates' (Atualizações) | 'installs' (Instalações)
  const [activeTab, setActiveTab] = useState<Routine801Tab>(target ? 'installs' : 'updates');

  const catalog = useRoutine801Catalog(isOpen, target?.serverUrl);
  const consoleState = useRoutine801Console();

  const currentCatalog = activeTab === 'updates' ? catalog.updatesCatalog : catalog.installsCatalog;
  const filters = useRoutine801Filters(currentCatalog.funcionalidades, target?.search);
  const selection = useRoutine801Selection(filters.filteredList);
  const inspector = useRoutine801Inspector(currentCatalog.repositorios);
  const execution = useRoutine801Execution({
    repositorios: currentCatalog.repositorios,
    serverUrlInput: catalog.serverUrlInput,
    fetchCatalogs: catalog.fetchCatalogs,
    setErrorBanner: catalog.setErrorBanner,
    setIsConsoleExpanded: consoleState.setIsConsoleExpanded,
    clearSelection: selection.clearSelection,
    apiOnly: Boolean(target)
  });

  useRoutine801Shortcuts({
    isOpen,
    isDirectInstallOpen: execution.isDirectInstallOpen,
    hasInspectedFeature: !!inspector.inspectedFeature,
    isConfigOpen: catalog.isConfigOpen,
    isConsoleExpanded: consoleState.isConsoleExpanded,
    searchInputRef: filters.searchInputRef,
    closeDirectInstall: () => execution.setIsDirectInstallOpen(false),
    closeInspector: () => inspector.setInspectedFeature(null),
    closeConfig: () => catalog.setIsConfigOpen(false),
    closeConsole: () => consoleState.setIsConsoleExpanded(false),
    onClose
  });

  const handleChangeTab = (tab: Routine801Tab) => {
    setActiveTab(tab);
    selection.clearSelection();
  };

  const selectedCount = Object.keys(selection.selectedFeatures).length;
  const batchOverride = selection.batchVersionOverride.trim() || undefined;

  if (!isOpen) return null;

  return (
    <Modal
      open
      onClose={onClose}
      bare
      panelClassName="relative flex flex-col w-full max-w-7xl h-[92vh] bg-card text-card-foreground border border-border rounded-lg shadow-lg overflow-hidden"
      closeOnBackdrop={false}
    >
      <Routine801Header
        connectionHealth={catalog.connectionHealth}
        serverUrlInput={catalog.serverUrlInput}
        isConfigOpen={catalog.isConfigOpen}
        isLoading={catalog.isLoading}
        isExecuting={execution.isExecuting}
        executeVia={execution.executeVia}
        fixedServer={Boolean(target)}
        onToggleConfig={() => catalog.setIsConfigOpen(!catalog.isConfigOpen)}
        onChangeExecuteVia={execution.setExecuteVia}
        onOpenDirectInstall={() => execution.setIsDirectInstallOpen(true)}
        onRefresh={() => catalog.fetchCatalogs()}
        onClose={onClose}
      />

      {catalog.isConfigOpen && (
        <Routine801ConfigPanel
          serverUrlInput={catalog.serverUrlInput}
          isTestingConnection={catalog.isTestingConnection}
          connectionHealth={catalog.connectionHealth}
          onChangeUrl={catalog.setServerUrlInput}
          onTestConnection={catalog.handleTestConnection}
          onSave={catalog.handleSaveServerUrl}
        />
      )}

      {/* Banner de Erro Global */}
      {catalog.errorBanner && (
        <div className="px-5 py-2.5 bg-danger/10 border-b border-danger/25 flex items-center justify-between text-xs text-danger shrink-0">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{catalog.errorBanner}</span>
          </div>
          <button
            onClick={() => catalog.setErrorBanner(null)}
            className="text-danger hover:text-danger underline text-xs ml-4"
          >
            Dispensar
          </button>
        </div>
      )}

      <Routine801Toolbar
        activeTab={activeTab}
        updatesCount={catalog.updatesCatalog.funcionalidades.length}
        installsCount={catalog.installsCatalog.funcionalidades.length}
        searchQuery={filters.searchQuery}
        typeFilter={filters.typeFilter}
        statusFilter={filters.statusFilter}
        versionFilter={filters.versionFilter}
        versionFamilies={filters.versionFamilies}
        filteredCount={filters.filteredList.length}
        searchInputRef={filters.searchInputRef}
        onChangeTab={handleChangeTab}
        onChangeSearch={filters.setSearchQuery}
        onChangeType={filters.setTypeFilter}
        onChangeStatus={filters.setStatusFilter}
        onChangeVersion={filters.setVersionFilter}
        onSelectAllFiltered={selection.handleSelectAllFiltered}
      />

      <div className="relative flex-1 flex overflow-hidden">
        <div className="flex-1 overflow-y-auto">
          <Routine801Table
            filteredList={filters.filteredList}
            selectedFeatures={selection.selectedFeatures}
            inspectedFeature={inspector.inspectedFeature}
            activeTab={activeTab}
            isLoading={catalog.isLoading}
            isExecuting={execution.isExecuting}
            hasActiveFilters={
              !!filters.searchQuery ||
              filters.typeFilter !== 'ALL' ||
              filters.statusFilter !== 'ALL' ||
              filters.versionFilter !== 'ALL'
            }
            onClearFilters={filters.clearFilters}
            onToggleSelectAll={selection.handleToggleSelectAll}
            onToggleSelectItem={selection.handleToggleSelectItem}
            onInspect={inspector.handleInspectFeature}
            onExecute={(features) => execution.handleExecute(features)}
          />
        </div>

        {inspector.inspectedFeature && (
          <Routine801Inspector
            feature={inspector.inspectedFeature}
            effectiveFeature={inspector.inspectedEffectiveFeature}
            customVersion={inspector.inspectedCustomVersion}
            repo={inspector.inspectedRepo}
            commands={inspector.inspectedCommands}
            copiedKey={inspector.copiedKey}
            activeTab={activeTab}
            isExecuting={execution.isExecuting}
            onChangeCustomVersion={inspector.setInspectedCustomVersion}
            onCopy={inspector.handleCopyText}
            onClose={() => inspector.setInspectedFeature(null)}
            canRegister={execution.executeVia !== 'api'}
            onExecute={execution.handleExecute}
          />
        )}
      </div>

      {selectedCount > 0 && (
        <Routine801BatchBar
          selectedCount={selectedCount}
          activeTab={activeTab}
          isExecuting={execution.isExecuting}
          batchVersionOverride={selection.batchVersionOverride}
          onChangeVersionOverride={selection.setBatchVersionOverride}
          onClearSelection={selection.clearSelection}
          onRegisterRepos={
            execution.executeVia === 'api'
              ? undefined
              : () => execution.handleExecute(Object.values(selection.selectedFeatures), 'repo_add_only', batchOverride)
          }
          onInstall={() =>
            execution.handleExecute(Object.values(selection.selectedFeatures), 'install', batchOverride)
          }
        />
      )}

      {consoleState.isConsoleExpanded && (
        <Routine801Console
          isExecuting={execution.isExecuting}
          executingTargetName={execution.executingTargetName}
          consoleLogs={consoleState.consoleLogs}
          displayedLogs={consoleState.displayedLogs}
          logFilter={consoleState.logFilter}
          onChangeFilter={consoleState.setLogFilter}
          onClear={() => consoleState.setConsoleLogs([])}
          onCollapse={() => consoleState.setIsConsoleExpanded(false)}
        />
      )}

      <Routine801Footer
        filteredCount={filters.filteredList.length}
        lastResult={execution.lastResult}
        consoleLogCount={consoleState.consoleLogs.length}
        isConsoleExpanded={consoleState.isConsoleExpanded}
        onToggleConsole={() => consoleState.setIsConsoleExpanded(!consoleState.isConsoleExpanded)}
        onClose={onClose}
      />

      {execution.isDirectInstallOpen && (
        <Routine801DirectInstallModal
          nome={execution.directInstallNome}
          versao={execution.directInstallVersao}
          tipo={execution.directInstallTipo}
          action={execution.directInstallAction}
          onChangeNome={execution.setDirectInstallNome}
          onChangeVersao={execution.setDirectInstallVersao}
          onChangeTipo={execution.setDirectInstallTipo}
          onChangeAction={execution.setDirectInstallAction}
          onCancel={() => execution.setIsDirectInstallOpen(false)}
          onExecute={execution.handleDirectInstallExecute}
        />
      )}
    </Modal>
  );
};
