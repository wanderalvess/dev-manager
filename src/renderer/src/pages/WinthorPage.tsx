import React, { useEffect, useMemo, useState } from 'react';
import { OnboardingTour } from '../components/onboarding/OnboardingTour';
import { usePageTour } from '../components/onboarding/usePageTour';
import { WINTHOR_TOUR_STEPS, WINTHOR_TOUR_STORAGE_KEY } from '../components/onboarding/pageTours/winthorTour';
import { computeStackTopology } from '../utils/dockerContainerUtils';
import { WinthorHeader } from '../components/winthor/WinthorHeader';
import { WinthorModals } from '../components/winthor/WinthorModals';
import { LocalWinthorAssistantModal } from '../components/winthor/LocalWinthorAssistantModal';
import { WinthorEmptyState } from '../components/winthor/WinthorEmptyState';
import { WinthorGuide } from '../components/winthor/WinthorGuide';
import { computeWinthorGuide, type GuideActionId } from '../utils/winthorGuide';
import { onInfrFirstStepsRequested, takePendingInfrFirstSteps } from '../utils/infrDeepLink';
import { ContainerTopologyBus } from '../components/containers/topology/ContainerTopologyBus';
import { usePageRefresh } from '../hooks/app/usePageRefresh';
import { useDockerData } from '../hooks/containers/useDockerData';
import { useContainerErrors } from '../hooks/containers/useContainerErrors';
import { useWslDistroControls } from '../hooks/containers/useWslDistroControls';
import { useContainerSequenceProgress } from '../hooks/containers/useContainerSequenceProgress';
import { useContainerEnvironments } from '../hooks/containers/useContainerEnvironments';
import { useContainerLogs } from '../hooks/containers/useContainerLogs';
import { useContainerActions } from '../hooks/containers/useContainerActions';
import { useContainerToolModals } from '../hooks/containers/useContainerToolModals';
import { useWslSnapshots } from '../hooks/containers/useWslSnapshots';
import { useInfrBootstrap } from '../hooks/containers/useInfrBootstrap';
import { useActiveEnvironment } from '../hooks/containers/useActiveEnvironment';
import { useLocalWinthor } from '../hooks/containers/useLocalWinthor';
import { useLocalWinthorActions } from '../hooks/containers/useLocalWinthorActions';
import { computeLocalWinthorGuide, localStackTopology } from '../utils/localWinthorTopology';

interface WinthorPageProps {
  isActive?: boolean;
}

/** Stack WinThor (Oracle XE, WTA, WSH) e distros WSL2: topologia, subir a sequência, snapshots e bootstrap INFR. */
export const WinthorPage: React.FC<WinthorPageProps> = ({ isActive }) => {
  const tour = usePageTour(WINTHOR_TOUR_STORAGE_KEY);

  const data = useDockerData(isActive);
  const errors = useContainerErrors(data);
  const wsl = useWslDistroControls(data, errors);
  const sequence = useContainerSequenceProgress();
  const envs = useContainerEnvironments(data, errors, wsl, sequence);
  const logs = useContainerLogs();
  const actions = useContainerActions(data, errors);
  const tools = useContainerToolModals(data, errors);
  const snapshots = useWslSnapshots(data);
  const infr = useInfrBootstrap(data);

  // Pedido do onboarding (etapa Ambiente → Começar do zero): abre o assistente em Primeiros passos
  useEffect(() => {
    if (isActive && takePendingInfrFirstSteps()) infr.openInfrModal('firstSteps');
    return onInfrFirstStepsRequested(() => infr.openInfrModal('firstSteps'));
  }, [isActive]); // eslint-disable-line react-hooks/exhaustive-deps

  // Relê os ambientes quando algum container muda de estado, não a cada poll
  const containersSignature = useMemo(() => data.containers.map((c) => `${c.names}:${c.state}`).join('|'), [data.containers]);
  const activeEnv = useActiveEnvironment(data.selectedDistro || data.daemonStatus?.wslDistro || undefined, containersSignature);
  const local = useLocalWinthor(isActive);
  const refreshData = local.selected ? local.refresh : data.loadDockerData;
  usePageRefresh('winthor', refreshData);
  const localActions = useLocalWinthorActions(local);
  const [localAssistantOpen, setLocalAssistantOpen] = useState(false);
  // O assistente do ambiente escolhido: a conferência do Windows (Local) ou o dos containers
  const openAssistant = () => (local.selected ? setLocalAssistantOpen(true) : infr.openInfrModal());
  // A faixa de progresso é a mesma: a sequência dos containers ou a dos serviços do Windows
  const sequenceProgress = local.selected ? localActions.progress : sequence.sequenceProgress;
  // Uma topologia só para a tela: a dos serviços do Windows (Local) ou a dos containers
  const stackTopology = useMemo(
    () => (local.selected ? localStackTopology(local.status) : computeStackTopology(data.containers, activeEnv.activeName)),
    [local.selected, local.status, data.containers, activeEnv.activeName]
  );
  // Sem distro do WinThor e sem containers: a tela vira o ponto de partida do zero
  // Só a primeira leitura mostra "Lendo…": o polling relê a cada 12s e não pode esconder o guia nem a tela a cada vez
  const firstLoad = data.isLoading && !data.daemonStatus;
  const noWinthorDistro =
    !local.selected &&
    !firstLoad && data.containers.length === 0 && !data.availableDistros.some((d) => d.name.toLowerCase().includes('winthor'));

  const startStack = async () => {
    if (local.selected) return void localActions.startAll();
    const res = await envs.handleStartWinThorSequence(activeEnv.group);
    if (res?.success && res.notes.length) activeEnv.notify(res.notes.join(' '));
  };

  const winthorDistro = useMemo(() => data.availableDistros.find((d) => d.name.toLowerCase().includes('winthor'))?.name, [data.availableDistros]);

  const guide = useMemo(
    () =>
      local.selected
        ? computeLocalWinthorGuide(local.status, local.error, localActions.progress.running)
        : computeWinthorGuide({ daemonRunning: data.daemonStatus ? data.daemonStatus.running : null, sequenceRunning: sequence.sequenceProgress.running, selectedDistro: data.selectedDistro, winthorDistro, topology: stackTopology }),
    [local.selected, local.status, local.error, localActions.progress.running, data.daemonStatus, sequence.sequenceProgress.running, data.selectedDistro, winthorDistro, stackTopology]
  );

  const onGuideAction = (id: GuideActionId, value?: string) => {
    if (id === 'use-distro' && value) void wsl.handleSelectDistro(value);
    else if (id === 'start-docker') void wsl.handleStartDockerDaemon();
    else if (id === 'start-stack') void startStack();
    else if (id === 'start-local-db') void localActions.startAll({ wtaByBat: true });
    else if (id === 'stop-stack') void localActions.stopAll();
    else if (id === 'create') openAssistant();
    else if (id === 'open-portal') window.electronAPI?.openExternal?.(`http://localhost:${stackTopology.wta.port}/wta/`);
    else if (id === 'update-wsh') tools.openWshTools(stackTopology.wsh.container, 'update');
  };

  return (
    <div className="flex flex-col h-full w-full bg-background overflow-hidden select-none">
      <WinthorHeader
        daemonStatus={data.daemonStatus}
        selectedDistro={data.selectedDistro}
        availableDistros={data.availableDistros}
        isSwitchingDistro={wsl.isSwitchingDistro}
        isOpeningWslTerminal={wsl.isOpeningWslTerminal}
        isTerminatingDistro={wsl.isTerminatingDistro}
        onSelectDistro={wsl.handleSelectDistro}
        onOpenWslTerminal={wsl.handleOpenWslTerminal}
        onTerminateDistro={wsl.handleTerminateDistro}
        onStartDockerDaemon={wsl.handleStartDockerDaemon}
        isStartingDaemon={wsl.isStartingDaemon}
        sequenceProgress={sequenceProgress}
        containersCount={data.containers.length}
        onStartWinThorSequence={startStack}
        activeEnv={activeEnv}
        local={local}
        onStopLocal={() => void localActions.stopAll()}
        onOpenSnapshotsModal={snapshots.openSnapshotsModal}
        onOpenInfrModal={openAssistant}
        isLoading={local.selected ? local.loading : data.isLoading}
        onRefreshData={refreshData}
        onOpenTour={tour.open}
        copyWslIp={wsl.copyWslIp}
        wslIpFeedback={wsl.wslIpFeedback}
      />

      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden pb-8">
        {noWinthorDistro ? (
          <WinthorEmptyState
            hasWsl={data.availableDistros.length > 0}
            onStart={() => infr.openInfrModal('firstSteps')}
            onOpenSnapshots={snapshots.openSnapshotsModal}
          />
        ) : (
          <>
          {local.selected && !local.status && !local.error ? (
            <p className="mx-7 mt-3 text-xs text-muted-foreground" role="status">Lendo os serviços do Windows…</p>
          ) : !local.selected && firstLoad ? (
            <p className="mx-7 mt-3 text-xs text-muted-foreground" role="status">Lendo o estado do Docker e dos containers… (pode levar alguns segundos)</p>
          ) : (
            <WinthorGuide guide={guide} onAction={onGuideAction} />
          )}
          <ContainerTopologyBus
            stackTopology={stackTopology}
            selectedDistro={data.selectedDistro}
            daemonStatus={data.daemonStatus}
            onOpenWslTerminal={() => wsl.handleOpenWslTerminal()}
            onOpenOracleTools={tools.openOracleTools}
            onOpenWtaTools={tools.openWtaTools}
            onOpenWshTools={(c, tab) => tools.openWshTools(c, tab)}
            copyFeedback={logs.copyFeedback}
            onCopyText={(text, key) => logs.copyToClipboard(text, key)}
            containers={data.containers}
            local={local.selected ? { supported: local.status?.supported ?? false } : undefined}
            onOpenLogs={(c) => void logs.handleOpenLogs(c)}
            emptyState={local.selected || firstLoad ? undefined : { onCreate: guide.status === 'not-created' ? openAssistant : undefined }}
            localActions={local.selected ? { busy: localActions.progress.running, start: (role) => void localActions.startRole(role), stop: (role) => void localActions.stopRole(role) } : undefined}
          />
          </>
        )}
      </div>

      <LocalWinthorAssistantModal open={localAssistantOpen && local.selected} onClose={() => setLocalAssistantOpen(false)} local={local} />

      <WinthorModals data={data} errors={errors} wsl={wsl} tools={tools} snapshots={snapshots} infr={infr} logs={logs} onStartContainer={(c) => void actions.handleContainerAction(c, 'start')} />

      <OnboardingTour
        steps={WINTHOR_TOUR_STEPS}
        isOpen={tour.isOpen}
        onClose={tour.close}
        storageKey={WINTHOR_TOUR_STORAGE_KEY}
      />
    </div>
  );
};
