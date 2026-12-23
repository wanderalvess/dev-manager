import React, { useState, useEffect, useRef } from 'react';
import type { RoutineDownloadResult } from '../../../../shared/types';
import type { CcwModalTab } from '../../utils/ccwModalUtils';
import { useCcwInstall } from '../../hooks/ccw/useCcwInstall';
import { useAzureRoutineInstall } from '../../hooks/ccw/useAzureRoutineInstall';
import { useCcwCatalog } from '../../hooks/ccw/useCcwCatalog';
import { useCcwRollback } from '../../hooks/ccw/useCcwRollback';
import { useCcwBatch } from '../../hooks/ccw/useCcwBatch';
import { CcwFeedbackAlerts } from './CcwFeedbackAlerts';
import { CcwDownloadTab } from './CcwDownloadTab';
import { CcwAzureTab } from './CcwAzureTab';
import { JiraIssueSearch } from './JiraIssueSearch';
import { CcwLocalFileTab } from './CcwLocalFileTab';
import { CcwCatalogTab } from './CcwCatalogTab';
import { CcwRollbackTab } from './CcwRollbackTab';
import { CcwBatchTab } from './CcwBatchTab';

interface CcwRoutinePanelProps {
  activeTab: CcwModalTab;
  /** Rotina que já vem preenchida; o painel é montado de novo para cada uma. */
  initialRoutineName?: string;
  appPath?: string;
  /** Pastas de módulo que existem no catálogo (para a atualização em lote por módulo). */
  moduleOptions?: string[];
  onSuccess: () => void;
  onSelectTab?: (tab: CcwModalTab) => void;
  /** Algo em andamento cujo resultado se perderia ao sair daqui. */
  onBusyChange?: (busy: boolean) => void;
}

const NO_MODULES: string[] = [];

/** Baixar, instalar de arquivo, voltar versão e atualizar em lote: o conteúdo da janela e do detalhe da rotina. */
export const CcwRoutinePanel: React.FC<CcwRoutinePanelProps> = ({
  activeTab,
  initialRoutineName = '',
  appPath = '',
  moduleOptions = NO_MODULES,
  onSuccess,
  onSelectTab,
  onBusyChange
}) => {
  const [result, setResult] = useState<RoutineDownloadResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const install = useCcwInstall({ onSuccess, setResult, setErrorMsg });
  const azure = useAzureRoutineInstall({ onSuccess, setResult, setErrorMsg });
  const catalog = useCcwCatalog();
  const rollback = useCcwRollback({ initialRoutineName, onSuccess, setErrorMsg });
  const batch = useCcwBatch(onSuccess, moduleOptions);

  const { setRoutineInput } = install;
  const { setRoutineInput: setAzureRoutineInput } = azure;
  const { rollbackRoutine, setRollbackRoutine, fetchBackups } = rollback;

  useEffect(() => {
    if (!initialRoutineName) return;
    setRoutineInput(initialRoutineName);
    setAzureRoutineInput(initialRoutineName);
  }, [initialRoutineName, setRoutineInput, setAzureRoutineInput]);

  // Trocar de aba limpa o resultado da anterior; no Histórico, já busca as cópias da rotina
  const rollbackName = useRef(rollbackRoutine);
  rollbackName.current = rollbackRoutine;
  useEffect(() => {
    setResult(null);
    setErrorMsg(null);
    if (activeTab === 'rollback' && rollbackName.current) void fetchBackups(rollbackName.current);
  }, [activeTab, fetchBackups]);

  const busy = install.isSubmitting || azure.isInstalling || batch.isBatchRunning || !!rollback.restoringBackupPath || !!rollback.deletingBackupPath;
  const onBusyRef = useRef(onBusyChange);
  onBusyRef.current = onBusyChange;
  useEffect(() => onBusyRef.current?.(busy), [busy]);

  return (
    <div className="space-y-4">
    <CcwFeedbackAlerts result={result} errorMsg={errorMsg} />

    {activeTab === 'download' && (
      <CcwDownloadTab
        appPath={appPath}
        routineInput={install.routineInput}
        onRoutineInputChange={install.setRoutineInput}
        normalized={install.normalized}
        winthorVersion={install.winthorVersion}
        onWinthorVersionChange={install.setWinthorVersion}
        cycles={install.cycles}
        isLoadingCycles={install.isLoadingCycles}
        onReloadCycles={install.reloadCycles}
        targetModule={install.targetModule}
        onTargetModuleChange={install.setTargetModule}
        customDownloadUrl={install.customDownloadUrl}
        onCustomDownloadUrlChange={install.setCustomDownloadUrl}
        estimatedDownloadUrl={install.estimatedDownloadUrl}
        backupExisting={install.backupExisting}
        onBackupExistingChange={install.setBackupExisting}
        isSubmitting={install.isSubmitting}
        onSubmit={install.handleDownload}
        canInstall={!!appPath}
      />
    )}

    {activeTab === 'azure' && (
      <CcwAzureTab
        issueSearch={
          <JiraIssueSearch
            issueInput={azure.issueSearch.issueInput}
            onIssueInputChange={azure.issueSearch.setIssueInput}
            onSearch={azure.issueSearch.search}
            result={azure.issueSearch.result}
            isLoading={azure.issueSearch.isLoading}
            onPickVersion={azure.pickIssueVersion}
            selectedVersion={azure.version}
          />
        }
        routineInput={azure.routineInput}
        onRoutineInputChange={azure.setRoutineInput}
        version={azure.version}
        onVersionChange={azure.setVersion}
        onSelectRelease={azure.selectRelease}
        backupExisting={azure.backupExisting}
        onBackupExistingChange={azure.setBackupExisting}
        buildsResult={azure.buildsResult}
        branchView={azure.branchView}
        branchKey={azure.branchKey}
        onBranchKeyChange={azure.setBranchKey}
        isLoadingBuilds={azure.isLoadingBuilds}
        isInstalling={azure.isInstalling}
        onSearch={azure.searchBuilds}
        onSubmit={azure.install}
      />
    )}

    {activeTab === 'file' && (
      <CcwLocalFileTab
        appPath={appPath}
        localFilePath={install.localFilePath}
        onSelectFile={install.handleSelectLocalFile}
        localRoutineName={install.localRoutineName}
        onLocalRoutineNameChange={install.setLocalRoutineName}
        localTargetModule={install.localTargetModule}
        onLocalTargetModuleChange={install.setLocalTargetModule}
        localBackup={install.localBackup}
        onLocalBackupChange={install.setLocalBackup}
        isSubmitting={install.isSubmitting}
        onSubmit={install.handleInstallLocal}
        canInstall={!!appPath}
      />
    )}

    {activeTab === 'catalog' && (
      <CcwCatalogTab
        catalogItems={catalog.catalogItems}
        filteredCatalog={catalog.filteredCatalog}
        isLoadingCatalog={catalog.isLoadingCatalog}
        catalogSearch={catalog.catalogSearch}
        onCatalogSearchChange={catalog.setCatalogSearch}
        catalogMessage={catalog.catalogMessage}
        catalogAuthCookie={catalog.catalogAuthCookie}
        onCatalogAuthCookieChange={catalog.setCatalogAuthCookie}
        onLoadCatalog={catalog.handleLoadCatalog}
        onPickRoutine={(rotina) => {
          setRoutineInput(rotina);
          onSelectTab?.('download');
        }}
      />
    )}

    {activeTab === 'rollback' && (
      <CcwRollbackTab
        rollbackRoutine={rollback.rollbackRoutine}
        onRollbackRoutineChange={setRollbackRoutine}
        onSearch={() => fetchBackups(rollback.rollbackRoutine)}
        isLoadingBackups={rollback.isLoadingBackups}
        rollbackSuccessMsg={rollback.rollbackSuccessMsg}
        backups={rollback.backups}
        restoringBackupPath={rollback.restoringBackupPath}
        deletingBackupPath={rollback.deletingBackupPath}
        confirmingRestorePath={rollback.confirmingRestorePath}
        confirmingDeletePath={rollback.confirmingDeletePath}
        onRestore={rollback.handleRestoreBackup}
        onDelete={rollback.handleDeleteBackup}
        onCancelRestore={() => rollback.setConfirmingRestorePath(null)}
        onCancelDelete={() => rollback.setConfirmingDeletePath(null)}
      />
    )}

    {activeTab === 'batch' && (
      <CcwBatchTab
        targetType={batch.batchTargetType}
        onTargetTypeChange={batch.setBatchTargetType}
        moduleFolder={batch.batchModuleFolder}
        onModuleFolderChange={batch.setBatchModuleFolder}
        moduleOptions={moduleOptions}
        customCodes={batch.batchCustomCodes}
        onCustomCodesChange={batch.setBatchCustomCodes}
        winthorVersion={batch.batchWinthorVersion}
        onWinthorVersionChange={batch.setBatchWinthorVersion}
        backupExisting={batch.batchBackupExisting}
        onBackupExistingChange={batch.setBatchBackupExisting}
        isRunning={batch.isBatchRunning}
        onStart={batch.handleStartBatchDownload}
        error={batch.batchError}
        summary={batch.batchSummary}
        progressList={batch.batchProgressList}
      />
    )}
    </div>
  );
};
