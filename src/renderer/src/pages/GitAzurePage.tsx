import React, { useEffect, useMemo } from 'react';
import type { GitProjectInfo } from '../../../shared/types';
import { OnboardingTour } from '../components/onboarding/OnboardingTour';
import { usePageTour } from '../components/onboarding/usePageTour';
import { GIT_TOUR_STEPS, GIT_TOUR_STORAGE_KEY } from '../components/onboarding/pageTours/gitAzureTour';
import { buildTargetBranchOptions } from '../utils/gitPageUtils';
import { getPrBlockedReason } from '../utils/gitViewUtils';
import { useGitOutput } from '../hooks/git/useGitOutput';
import { useGitSettingsSync } from '../hooks/git/useGitSettingsSync';
import { useGitProjectState } from '../hooks/git/useGitProjectState';
import { useGitOperations } from '../hooks/git/useGitOperations';
import { useGitPublish } from '../hooks/git/useGitPublish';
import { useGitUnpushedCounts } from '../hooks/git/useGitUnpushedCounts';
import { useGitRepoFilter } from '../hooks/git/useGitRepoFilter';
import { onGitRepoRequested } from '../utils/gitDeepLink';
import { isBranchLocalOnly } from '../utils/gitPublishViewUtils';
import { useGitBranchModal } from '../hooks/git/useGitBranchModal';
import { useGitCommit } from '../hooks/git/useGitCommit';
import { useGitHistory } from '../hooks/git/useGitHistory';
import { useGitDiff } from '../hooks/git/useGitDiff';
import { useGitTaskBranch } from '../hooks/git/useGitTaskBranch';
import { GitPageHeader } from '../components/git/GitPageHeader';
import { SideListRail } from '../components/ui/SideList';
import { useSideListCollapsed } from '../hooks/app/useSideListCollapsed';
import { GitRepoList } from '../components/git/GitRepoList';
import { GitProjectTitleBar } from '../components/git/GitProjectTitleBar';
import { GitBranchActionsBar } from '../components/git/GitBranchActionsBar';
import { GitPendingChangesPanel } from '../components/git/GitPendingChangesPanel';
import { GitPullRequestPanel } from '../components/git/GitPullRequestPanel';
import { GitOutputConsole } from '../components/git/GitOutputConsole';
import { GitEmptyState } from '../components/git/GitEmptyState';
import { GitBranchModal } from '../components/git/modals/GitBranchModal';
import { GitCommitModal } from '../components/git/modals/GitCommitModal';
import { useAlteredPoms } from '../hooks/deploy/useAlteredPoms';
import { alteredPomsInCommit } from '../utils/alteredPoms';
import { GitHistoryModal } from '../components/git/modals/GitHistoryModal';
import { GitDiffModal } from '../components/git/modals/GitDiffModal';
import { GitTaskBranchModal } from '../components/git/modals/GitTaskBranchModal';
import { AzureArtifactsModal } from '../components/git/modals/AzureArtifactsModal';
import { useAzureArtifacts } from '../hooks/git/useAzureArtifacts';
import type { SettingsTab } from '../components/settings/settingsSections';

interface GitAzurePageProps {
  projects: GitProjectInfo[];
  onRefreshProjects: () => void | Promise<void>;
  isRefreshing: boolean;
  onNavigateToSettings?: (tab: SettingsTab) => void;
  settingsVersion?: number;
}

export const GitAzurePage: React.FC<GitAzurePageProps> = ({
  projects,
  onRefreshProjects,
  isRefreshing,
  onNavigateToSettings,
  settingsVersion
}) => {
  const alteredPoms = useAlteredPoms();
  const tour = usePageTour(GIT_TOUR_STORAGE_KEY);
  const [listCollapsed, setListCollapsed] = useSideListCollapsed('git');
  const { gitOutput, gitOutputIsError, setGitOutput, setGitOutputIsError, resetOutput } = useGitOutput();
  const outputControls = { setGitOutput, setGitOutputIsError };

  const { targetBranch, setTargetBranch, preferredTarget } = useGitSettingsSync(settingsVersion, onRefreshProjects);

  const { unpushedCounts, refreshUnpushedCounts } = useGitUnpushedCounts(settingsVersion);

  const {
    selectedPath,
    setSelectedPath,
    searchTerm,
    setSearchTerm,
    filteredProjects,
    currentProject,
    uncommittedCounts,
    pendingChanges,
    pendingChangesError,
    isLoadingPendingChanges,
    refreshPendingChanges,
    refreshUncommittedCounts,
    refreshAfterGitChange
  } = useGitProjectState({
    projects,
    settingsVersion,
    onRefreshProjects,
    refreshUnpushedCounts,
    resetOutput
  });
  const repoFilter = useGitRepoFilter({
    projects,
    searchedProjects: filteredProjects,
    uncommittedCounts,
    unpushedCounts
  });

  // Pedido de outra tela (busca rápida): seleciona o repositório e tira os filtros que o esconderiam
  const { setFilter: setRepoFilter } = repoFilter;
  useEffect(
    () =>
      onGitRepoRequested((repoPath) => {
        setSelectedPath(repoPath);
        setSearchTerm('');
        setRepoFilter('all');
      }),
    [setSelectedPath, setSearchTerm, setRepoFilter]
  );

  const targetBranchOptions = useMemo(
    () =>
      currentProject
        ? buildTargetBranchOptions({
            remoteBranches: currentProject.remoteBranches,
            currentBranch: currentProject.currentBranch,
            selected: targetBranch,
            preferred: preferredTarget
          })
        : [],
    [currentProject, targetBranch, preferredTarget]
  );

  // Estando na branch escolhida como destino (ex.: em develop), o PR para ela mesma não faz sentido:
  // sugere a primeira outra opção em vez de deixar o painel bloqueado.
  const effectiveTargetBranch =
    currentProject && targetBranch === currentProject.currentBranch
      ? (targetBranchOptions[0] ?? targetBranch)
      : targetBranch;

  const prBlockedReason = getPrBlockedReason(currentProject, effectiveTargetBranch);

  const publish = useGitPublish({ currentProject, ...outputControls, refreshAfterGitChange });
  const isLocalOnly = isBranchLocalOnly(currentProject);

  const ops = useGitOperations({
    currentProject,
    selectedPath,
    targetBranch: effectiveTargetBranch,
    prBlockedReason,
    ensurePublishedForPr: publish.ensurePublishedForPr,
    ...outputControls,
    refreshAfterGitChange,
    refreshUncommittedCounts
  });
  const branchModal = useGitBranchModal({
    currentProject,
    isExecutingGit: ops.isExecutingGit,
    setIsExecutingGit: ops.setIsExecutingGit,
    ...outputControls,
    refreshAfterGitChange
  });
  const commit = useGitCommit({ currentProject, ...outputControls, refreshAfterGitChange });
  const history = useGitHistory(currentProject);
  const diff = useGitDiff(currentProject);
  const taskBranch = useGitTaskBranch({ currentProject, ...outputControls, refreshAfterGitChange });
  const artifacts = useAzureArtifacts(currentProject);

  return (
    <div className="h-full w-full flex flex-col gap-3 px-4 py-3 md:px-5 md:py-4 overflow-hidden">
      <GitPageHeader
        projectCount={projects.length}
        localOnlyCount={repoFilter.filterCounts['local-only']}
        changesCount={repoFilter.filterCounts.changes}
        isBusy={isRefreshing || ops.isSyncing}
        onOpenTour={() => {
          // O tour aponta para a lista: recolhida, não haveria o que destacar
          setListCollapsed(false);
          tour.open();
        }}
        onSync={ops.handleSyncRepositories}
      />

      <div className={`flex-1 min-h-0 grid gap-4 overflow-hidden ${listCollapsed ? 'grid-cols-[60px_minmax(0,1fr)]' : 'grid-cols-1 lg:grid-cols-12'}`}>
        {listCollapsed ? (
          <SideListRail label="Repositórios" onExpand={() => setListCollapsed(false)} current={currentProject?.name} className="rounded-xl border overflow-hidden" />
        ) : (
          <GitRepoList
            projects={repoFilter.visibleProjects}
            selectedPath={currentProject?.path}
            uncommittedCounts={uncommittedCounts}
            unpushedCounts={unpushedCounts}
            filter={repoFilter.filter}
            filterCounts={repoFilter.filterCounts}
            searchTerm={searchTerm}
            onSearchChange={setSearchTerm}
            onFilterChange={repoFilter.setFilter}
            onSelect={setSelectedPath}
            onCollapse={() => setListCollapsed(true)}
          />
        )}

        {/* Coluna Direita: Detalhes do Repositório e Criador de Pull Request */}
        <div className={`${listCollapsed ? '' : 'lg:col-span-8 '}min-w-0 min-h-0 flex flex-col gap-3 overflow-y-auto overflow-x-hidden`}>
          {currentProject ? (
            <>
              <div className="bg-card rounded-xl border border-border divide-y divide-border [&>*]:px-5 [&>*]:py-4">
                <div className="space-y-3">
                  <GitProjectTitleBar
                    project={currentProject}
                    onOpenAzurePipelines={ops.handleOpenAzurePipelines}
                    onOpenRemoteRepo={ops.handleOpenRemoteRepo}
                    onOpenArtifacts={artifacts.canOpen ? artifacts.open : undefined}
                  />
                  <GitBranchActionsBar
                    project={currentProject}
                    isExecutingGit={ops.isExecutingGit || publish.isPublishing}
                    isPublishing={publish.isPublishing}
                    isLocalOnly={isLocalOnly}
                    hasPendingChanges={pendingChanges.length > 0}
                    pendingUnknown={!!pendingChangesError}
                    onPublish={publish.handlePublish}
                    onOpenBranchModal={() => branchModal.setIsBranchModalOpen(true)}
                    onOpenTaskBranchModal={taskBranch.openTaskBranchModal}
                    onOpenHistory={history.handleOpenHistory}
                    onOpenCommit={commit.openCommitModal}
                    onExecGit={ops.handleExecGit}
                  />
                </div>
                <GitPendingChangesPanel
                  files={pendingChanges}
                  isLoading={isLoadingPendingChanges}
                  error={pendingChangesError}
                  onRetry={() => void refreshPendingChanges(selectedPath)}
                  ideFeedback={ops.ideFeedback}
                  onOpenDiff={diff.handleOpenDiff}
                  onOpenFileInIde={ops.handleOpenFileInIde}
                />
                <GitPullRequestPanel
                  project={currentProject}
                  targetBranch={effectiveTargetBranch}
                  targetBranchOptions={targetBranchOptions}
                  prBlockedReason={prBlockedReason}
                  isLocalOnly={isLocalOnly}
                  unpushedCount={unpushedCounts[currentProject.path] ?? 0}
                  isBusy={ops.isOpeningPr || publish.isPublishing}
                  onTargetBranchChange={setTargetBranch}
                  onOpenPr={ops.handleOpenPr}
                />
              </div>

              {gitOutput && <GitOutputConsole output={gitOutput} isError={gitOutputIsError} />}
            </>
          ) : (
            <GitEmptyState hasProjects={projects.length > 0} onNavigateToSettings={onNavigateToSettings && (() => onNavigateToSettings('dirs'))} />
          )}
        </div>
      </div>

      {branchModal.isBranchModalOpen && currentProject && (
        <GitBranchModal
          project={currentProject}
          newBranchName={branchModal.newBranchName}
          branchFilter={branchModal.branchFilter}
          branchError={branchModal.branchError}
          isExecutingGit={ops.isExecutingGit}
          onNewBranchNameChange={branchModal.setNewBranchName}
          onBranchFilterChange={branchModal.setBranchFilter}
          onCheckout={branchModal.handleCheckoutBranch}
          onClose={branchModal.closeBranchModal}
        />
      )}

      {commit.isCommitModalOpen && currentProject && (
        <GitCommitModal
          project={currentProject}
          commitMessage={commit.commitMessage}
          commitError={commit.commitError}
          commitFiles={commit.commitFiles}
          alteredPoms={alteredPomsInCommit(alteredPoms, currentProject.path, commit.commitFiles.map((f) => f.path))}
          isLoadingFiles={commit.isLoadingCommitFiles}
          filesError={commit.commitFilesError}
          onRetryFiles={commit.openCommitModal}
          isCommitting={commit.isCommitting}
          onMessageChange={commit.setCommitMessage}
          onInspectFile={(filePath) => {
            commit.setIsCommitModalOpen(false);
            diff.handleOpenDiff(filePath);
          }}
          onConfirm={commit.handleCommitAndPush}
          onClose={() => commit.setIsCommitModalOpen(false)}
        />
      )}

      {history.isHistoryModalOpen && currentProject && (
        <GitHistoryModal
          project={currentProject}
          commits={history.commitHistory}
          isLoading={history.isLoadingHistory}
          error={history.historyError}
          copiedHash={history.copiedHash}
          onCopyHash={history.copyHash}
          onClose={() => history.setIsHistoryModalOpen(false)}
        />
      )}

      {diff.isDiffModalOpen && currentProject && (
        <GitDiffModal
          project={currentProject}
          files={diff.diffFiles}
          selectedFile={diff.selectedDiffFile}
          diffText={diff.diffText}
          renderedDiff={diff.renderedDiff}
          isLoading={diff.isLoadingDiff}
          error={diff.diffError}
          copiedKey={diff.copiedDiffKey}
          onCopyDiff={diff.copyDiff}
          onSelectFile={diff.handleSelectDiffFile}
          onOpenFileInIde={ops.handleOpenFileInIde}
          onCommit={() => {
            diff.setIsDiffModalOpen(false);
            commit.openCommitModal();
          }}
          onClose={() => diff.setIsDiffModalOpen(false)}
        />
      )}

      {taskBranch.isTaskBranchModalOpen && currentProject && (
        <GitTaskBranchModal
          project={currentProject}
          task={taskBranch}
          copiedKey={diff.copiedDiffKey}
          onCopy={diff.copyDiff}
          onNavigateToSettings={onNavigateToSettings}
        />
      )}

      {artifacts.isOpen && currentProject && <AzureArtifactsModal project={currentProject} state={artifacts} />}

      <OnboardingTour
        steps={GIT_TOUR_STEPS}
        isOpen={tour.isOpen}
        onClose={tour.close}
        storageKey={GIT_TOUR_STORAGE_KEY}
      />
    </div>
  );
};
