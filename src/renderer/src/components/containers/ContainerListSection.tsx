import React, { useState } from 'react';
import { Box, ChevronDown, ChevronRight, Play, RotateCw, Square, Loader2 } from 'lucide-react';
import type { DockerContainerInfo, DockerContainerStats } from '../../../../shared/types';
import { EmptyState, LoadState, UI_BUTTON_CLASS } from '../ui/LoadState';
import { ContainerCard } from './cards/ContainerCard';
import { ContainerCompactTable } from './ContainerCompactTable';
import { getStateBadge } from './ContainerStateBadge';
import type { ContainerActionsState } from '../../hooks/containers/useContainerActions';
import type { ContainerBatchState } from '../../hooks/containers/useContainerBatch';
import type { ContainerLogsState } from '../../hooks/containers/useContainerLogs';
import type { ContainerToolModalsState } from '../../hooks/containers/useContainerToolModals';
import {
  describeCriteria,
  describeNoContainers,
  groupByEnvironment,
  cleanContainerName,
  type ContainerListCriteria
} from '../../utils/containerListFilters';
import type { ContainerListLayout } from '../../hooks/containers/useContainerListView';

interface ContainerListSectionProps {
  containers: DockerContainerInfo[];
  filteredContainers: DockerContainerInfo[];
  containerStats: Record<string, DockerContainerStats>;
  selectedDistro: string;
  /** O estado do Docker já foi lido pelo menos uma vez. */
  dockerKnown: boolean;
  dockerRunning: boolean;
  isLoading: boolean;
  loadError: string | null;
  onReload: () => void;
  actions: ContainerActionsState;
  batch: ContainerBatchState;
  logs: ContainerLogsState;
  tools: ContainerToolModalsState;
  criteria: ContainerListCriteria;
  onClearFilters: () => void;
  layout: ContainerListLayout;
  grouped: boolean;
  /** Sobe/para o ambiente inteiro (banco antes do WTA); só para seções com nome de ambiente. */
  onStartEnv: (env: string) => void;
  onStopEnv: (env: string) => void;
  /** Ambiente com sequência em andamento (desabilita os botões). */
  busy: boolean;
}

export const ContainerListSection: React.FC<ContainerListSectionProps> = ({
  containers,
  filteredContainers,
  containerStats,
  selectedDistro,
  dockerKnown,
  dockerRunning,
  isLoading,
  loadError,
  onReload,
  actions,
  batch,
  logs,
  tools,
  criteria,
  onClearFilters,
  layout,
  grouped,
  onStartEnv,
  onStopEnv,
  busy
}) => {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const statsFor = (container: DockerContainerInfo) => {
    const cleanName = cleanContainerName(container);
    return (
      containerStats[container.id] ||
      containerStats[cleanName] ||
      Object.values(containerStats).find((s) => s.id.startsWith(container.id.slice(0, 10)) || s.name === cleanName)
    );
  };

  const renderList = (list: DockerContainerInfo[]) =>
    layout === 'compact' ? (
      <ContainerCompactTable
        containers={list}
        statsFor={statsFor}
        actionLoading={actions.actionLoading}
        selectedIds={batch.selectedContainerIds}
        onToggleSelect={batch.handleToggleSelectContainer}
        onAction={actions.handleContainerAction}
        onOpenLogs={(c) => logs.handleOpenLogs(c)}
        onOpenTerminal={actions.handleOpenTerminal}
        onOpenConsole={logs.handleOpenConsole}
        onInspect={actions.handleInspectContainer}
      />
    ) : (
      <div className="grid grid-cols-1 gap-3">
        {list.map((container) => (
          <ContainerCard
            key={container.id}
            container={container}
            stats={statsFor(container)}
            isLoadingAction={actions.actionLoading[container.id]}
            isOpeningTerminal={actions.isOpeningTerminal[container.id]}
            isLoadingInspect={actions.isLoadingInspect}
            copyFeedback={logs.copyFeedback}
            getStateBadge={getStateBadge}
            onCopyText={(text, key) => logs.copyToClipboard(text, key)}
            onOpenOracleTools={tools.openOracleTools}
            onOpenWtaTools={tools.openWtaTools}
            onOpenWshTools={tools.openWshTools}
            onInspectContainer={actions.handleInspectContainer}
            onContainerAction={actions.handleContainerAction}
            onTogglePause={actions.handleTogglePause}
            onOpenTerminal={actions.handleOpenTerminal}
            onOpenLogs={(c) => logs.handleOpenLogs(c)}
            isSelected={batch.selectedContainerIds.has(container.id)}
            onToggleSelect={batch.handleToggleSelectContainer}
          />
        ))}
      </div>
    );

  if (filteredContainers.length === 0) {
    const noContainers = containers.length === 0;
    const empty = noContainers
      ? describeNoContainers(selectedDistro, dockerRunning)
      : { title: 'Nenhum container com estes filtros', description: `Filtrando por ${describeCriteria(criteria)}.` };
    return (
      <LoadState
        loading={isLoading && !dockerKnown}
        loadingLabel="Lendo os containers…"
        error={noContainers ? loadError : null}
        errorTitle="Não foi possível ler os containers"
        onRetry={onReload}
        isEmpty
        className="rounded-xl border border-dashed border-border"
        empty={
          <EmptyState
            icon={Box}
            title={empty.title}
            description={empty.description}
            className="rounded-xl border border-dashed border-border"
            action={
              <>
                {!noContainers && (
                  <button type="button" onClick={onClearFilters} className={UI_BUTTON_CLASS}>
                    Limpar filtros
                  </button>
                )}
                <button type="button" onClick={onReload} disabled={isLoading} className={UI_BUTTON_CLASS}>
                  <RotateCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} /> Recarregar
                </button>
              </>
            }
          />
        }
      />
    );
  }

  if (!grouped) {
    return (
      <div data-tour="container-list">
        {renderList(filteredContainers)}
      </div>
    );
  }

  const toggle = (key: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <div className="space-y-4" data-tour="container-list">
      {groupByEnvironment(filteredContainers).map((section) => {
        const key = section.env ?? '__outros__';
        const isCollapsed = collapsed.has(key);
        const total = section.containers.length;
        return (
          <section key={key} className="space-y-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggle(key)}
                aria-expanded={!isCollapsed}
                className="flex items-center gap-1.5 text-sm font-semibold text-foreground hover:text-primary cursor-pointer"
              >
                {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                {section.env ?? 'Outros'}
              </button>
              <span className="text-xs text-muted-foreground">
                {section.running} de {total} rodando
              </span>
              {section.env && (
                <div className="ml-auto flex items-center gap-1.5">
                  {busy && <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />}
                  <button
                    type="button"
                    disabled={busy || section.running === total}
                    onClick={() => onStartEnv(section.env!)}
                    title="Subir o ambiente na ordem: banco, WTA, WSH"
                    className="flex items-center gap-1 h-7 px-2.5 rounded-lg border border-border text-xs font-medium text-success hover:bg-success/10 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Play className="w-3 h-3" /> Subir ambiente
                  </button>
                  <button
                    type="button"
                    disabled={busy || section.running === 0}
                    onClick={() => onStopEnv(section.env!)}
                    title="Parar o ambiente na ordem: WSH, WTA, banco"
                    className="flex items-center gap-1 h-7 px-2.5 rounded-lg border border-border text-xs font-medium text-muted-foreground hover:text-danger hover:bg-danger/10 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Square className="w-3 h-3" /> Parar ambiente
                  </button>
                </div>
              )}
            </div>
            {!isCollapsed && renderList(section.containers)}
          </section>
        );
      })}
    </div>
  );
};
