import React from 'react';
import type { DockerDataState } from '../../hooks/containers/useDockerData';
import type { ContainerEnvironmentsState } from '../../hooks/containers/useContainerEnvironments';
import type { SequenceProgressState } from '../../hooks/containers/useContainerSequenceProgress';
import type { ContainerBatchState } from '../../hooks/containers/useContainerBatch';
import type { ContainerActionsState } from '../../hooks/containers/useContainerActions';
import type { ContainerLogsState } from '../../hooks/containers/useContainerLogs';
import type { ContainerToolModalsState } from '../../hooks/containers/useContainerToolModals';
import type { DockerComposeState } from '../../hooks/containers/useDockerCompose';
import type { DockerContainerInfo } from '../../../../shared/types';
import { DockerComposePanel } from './compose/DockerComposePanel';
import { ContainerGroupsBar } from './groups/ContainerGroupsBar';
import { ContainerBatchBar } from './batch/ContainerBatchBar';
import { ContainersStatusBar } from './ContainersStatusBar';
import { ContainersFilterBar } from './ContainersFilterBar';
import type { ContainerListViewState } from '../../hooks/containers/useContainerListView';
import { autoEnvironmentGroup, countHiddenSelected } from '../../utils/containerListFilters';
import { ContainerListSection } from './ContainerListSection';

interface ContainersMainAreaProps {
  data: DockerDataState;
  envs: ContainerEnvironmentsState;
  sequence: SequenceProgressState;
  batch: ContainerBatchState;
  actions: ContainerActionsState;
  logs: ContainerLogsState;
  tools: ContainerToolModalsState;
  compose: DockerComposeState;
  filteredContainers: DockerContainerInfo[];
  view: ContainerListViewState;
}

/** Área rolável: compose, grupos, barra de status/lote e lista de containers. */
export const ContainersMainArea: React.FC<ContainersMainAreaProps> = ({
  data,
  envs,
  sequence,
  batch,
  actions,
  logs,
  tools,
  compose,
  filteredContainers,
  view
}) => {
  const { containers } = data;
  const stoppedCount = containers.filter((c) => c.state !== 'running').length;
  const selectedCount = batch.selectedContainerIds.size;
  const hiddenSelectedCount = countHiddenSelected(batch.selectedContainerIds, filteredContainers);
  // Compose e Grupos vazios têm uma linha cada: lado a lado, não empurram a lista para baixo.
  const panelsAreEmpty =
    !compose.composeFilePath.trim() &&
    !compose.isComposeExpanded &&
    !compose.composeOutput &&
    compose.composeServices.length === 0 &&
    envs.environments.length === 0;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden space-y-3 pb-4">
      <div className={panelsAreEmpty ? 'grid gap-3 xl:grid-cols-2' : 'space-y-3'}>
        <DockerComposePanel compose={compose} />

        <ContainerGroupsBar
          environments={envs.environments}
          containers={containers}
          hasLoaded={data.hasLoaded}
          sequenceProgress={sequence.sequenceProgress}
          activeGroupId={envs.activeGroupId}
          onStartGroup={envs.handleStartEnvironment}
          onStopGroup={envs.handleStopEnvironment}
          onEditGroup={envs.openEditGroup}
          onDeleteGroup={(env) => envs.setEnvToDelete(env)}
          onCreateGroup={() => envs.openCreateGroup()}
          error={envs.environmentsError}
          onReload={() => void envs.loadEnvironments()}
        />
      </div>

      <div className="sticky top-0 z-30 space-y-2">
        <ContainersFilterBar view={view} shownCount={filteredContainers.length} hasLoaded={data.hasLoaded} />
        {selectedCount > 0 && (
          <ContainerBatchBar
            selectedCount={selectedCount}
            totalFilteredCount={filteredContainers.length}
            hiddenSelectedCount={hiddenSelectedCount}
            isAllSelected={filteredContainers.length > 0 && filteredContainers.every((c) => batch.selectedContainerIds.has(c.id))}
            onToggleSelectAll={batch.handleToggleSelectAll}
            onClearSelection={batch.handleClearSelection}
            onBatchStart={batch.handleBatchStart}
            onBatchStop={batch.handleBatchStop}
            onBatchRestart={batch.handleBatchRestart}
            onCreateGroupFromSelection={batch.handleCreateGroupFromSelection}
            isExecutingBatch={batch.isExecutingBatch}
            batchActionType={batch.batchActionType}
          />
        )}
      </div>

      <ContainersStatusBar
        stoppedCount={stoppedCount}
        isPruning={actions.isPruning}
        onPruneClick={() => actions.setShowPruneConfirm(true)}
      />

      {data.loadError && containers.length > 0 && (
        <p role="alert" className="rounded-xl bg-danger/10 px-3 py-2 text-xs text-foreground">
          A lista abaixo pode estar desatualizada. Última leitura falhou: {data.loadError}
        </p>
      )}

      <ContainerListSection
        containers={containers}
        filteredContainers={filteredContainers}
        containerStats={data.containerStats}
        selectedDistro={data.selectedDistro}
        hasLoaded={data.hasLoaded}
        dockerRunning={data.daemonStatus?.running ?? true}
        isLoading={data.isLoading}
        loadError={data.loadError}
        onReload={data.loadDockerData}
        actions={actions}
        batch={batch}
        logs={logs}
        tools={tools}
        criteria={view.criteria}
        onClearFilters={view.clear}
        layout={view.layout}
        grouped={view.grouped}
        busy={sequence.sequenceProgress.running}
        onStartEnv={(env) => void envs.handleStartActiveEnvironment(autoEnvironmentGroup(env, containers))}
        onStopEnv={(env) => void envs.handleStopEnvironment(autoEnvironmentGroup(env, containers), 'ambiente')}
      />
    </div>
  );
};
