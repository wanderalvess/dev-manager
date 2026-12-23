import React, { useEffect, useMemo, useState } from 'react';
import { wtaPortalUrl } from '../utils/wtaUtilsModalUtils';
import { OnboardingTour } from '../components/onboarding/OnboardingTour';
import { usePageTour } from '../components/onboarding/usePageTour';
import { WINTHOR_TOUR_STEPS, WINTHOR_TOUR_STORAGE_KEY } from '../components/onboarding/pageTours/winthorTour';
import { computeStackTopology } from '../utils/dockerContainerUtils';
import { WinthorHeader } from '../components/winthor/WinthorHeader';
import { WinthorModals } from '../components/winthor/WinthorModals';
import { LocalWinthorAssistantModal } from '../components/winthor/LocalWinthorAssistantModal';
import { WinthorEnvChoice } from '../components/winthor/WinthorEnvChoice';
import { LocalEnvPanel } from '../components/winthor/LocalEnvPanel';
import { DockerEnvPanel } from '../components/winthor/DockerEnvPanel';
import { WinthorManualModal, type WinthorManual } from '../components/winthor/WinthorManualModal';
import { computeWinthorGuide, type GuideActionId } from '../utils/winthorGuide';
import { onInfrFirstStepsRequested, takePendingInfrFirstSteps } from '../utils/infrDeepLink';
import { envSummary, showsEnv } from '../utils/winthorEnvChoice';
import { ContainersSequenceBanner } from '../components/containers/header/ContainersSequenceBanner';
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
import { useWinthorEnvView } from '../hooks/containers/useWinthorEnvView';
import { useLocalWinthor } from '../hooks/containers/useLocalWinthor';
import { useLocalWinthorActions } from '../hooks/containers/useLocalWinthorActions';
import { computeLocalWinthorGuide, localStackTopology } from '../utils/localWinthorTopology';

interface WinthorPageProps {
  isActive?: boolean;
}

/**
 * Ambiente WinThor (banco Oracle, WTA e WSH): a pessoa escolhe o instalado no Windows, o de containers ou os dois, e cada
 * um tem o próprio painel com estado, próximo passo, ações e assistente.
 */
export const WinthorPage: React.FC<WinthorPageProps> = ({ isActive }) => {
  const tour = usePageTour(WINTHOR_TOUR_STORAGE_KEY);
  const { view, setView } = useWinthorEnvView();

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
    // Montar do zero é do Docker: a tela por trás do assistente acompanha
    const openFirstSteps = () => {
      if (!showsEnv(view, 'docker')) setView(view === 'local' ? 'both' : 'docker');
      infr.openInfrModal('firstSteps');
    };
    if (isActive && takePendingInfrFirstSteps()) openFirstSteps();
    return onInfrFirstStepsRequested(openFirstSteps);
  }, [isActive, view]); // eslint-disable-line react-hooks/exhaustive-deps

  // Relê os ambientes quando algum container muda de estado, não a cada poll
  const containersSignature = useMemo(() => data.containers.map((c) => `${c.names}:${c.state}`).join('|'), [data.containers]);
  const activeEnv = useActiveEnvironment(data.selectedDistro || data.daemonStatus?.wslDistro || undefined, containersSignature);
  const local = useLocalWinthor(isActive, showsEnv(view, 'local'));
  const refreshData = async () => void (await Promise.all([local.refresh(), data.loadDockerData()]));
  usePageRefresh('winthor', refreshData);
  const localActions = useLocalWinthorActions(local);
  const [localAssistantOpen, setLocalAssistantOpen] = useState(false);
  const [manual, setManual] = useState<WinthorManual | null>(null);

  const localTopology = useMemo(() => localStackTopology(local.status), [local.status]);
  const dockerTopology = useMemo(() => computeStackTopology(data.containers, activeEnv.activeName), [data.containers, activeEnv.activeName]);
  // Só a primeira leitura mostra "Lendo…": o polling relê a cada 12s e não pode esconder o guia nem a tela a cada vez
  const firstLoad = data.isLoading && !data.daemonStatus;
  const winthorDistro = useMemo(() => data.availableDistros.find((d) => d.name.toLowerCase().includes('winthor'))?.name, [data.availableDistros]);
  const noWinthorDistro = !firstLoad && data.containers.length === 0 && !winthorDistro;

  const startStack = async () => {
    const res = await envs.handleStartWinThorSequence(activeEnv.group);
    if (res?.success && res.notes.length) activeEnv.notify(res.notes.join(' '));
  };

  const localGuide = useMemo(() => computeLocalWinthorGuide(local.status, local.error, localActions.progress.running), [local.status, local.error, localActions.progress.running]);
  const dockerGuide = useMemo(
    () => computeWinthorGuide({ daemonRunning: data.daemonStatus ? data.daemonStatus.running : null, sequenceRunning: sequence.sequenceProgress.running, selectedDistro: data.selectedDistro, winthorDistro, topology: dockerTopology }),
    [data.daemonStatus, sequence.sequenceProgress.running, data.selectedDistro, winthorDistro, dockerTopology]
  );
  const summaries = useMemo(
    () => ({
      local: envSummary('local', local.status || local.error ? localGuide : null, localTopology),
      docker: envSummary('docker', firstLoad ? null : dockerGuide, dockerTopology)
    }),
    [local.status, local.error, localGuide, localTopology, firstLoad, dockerGuide, dockerTopology]
  );

  const openPortal = (port: string) => void window.electronAPI?.openExternal?.(wtaPortalUrl(port));

  const onLocalGuideAction = (id: GuideActionId) => {
    if (id === 'start-stack') void localActions.startAll();
    else if (id === 'start-local-db') void localActions.startAll({ wtaByBat: true });
    else if (id === 'stop-stack') void localActions.stopAll();
    else if (id === 'create') setLocalAssistantOpen(true);
    else if (id === 'open-portal') openPortal(localTopology.wta.port);
  };

  const onDockerGuideAction = (id: GuideActionId, value?: string) => {
    if (id === 'use-distro' && value) void wsl.handleSelectDistro(value);
    else if (id === 'start-docker') void wsl.handleStartDockerDaemon();
    else if (id === 'start-stack') void startStack();
    else if (id === 'create') infr.openInfrModal();
    else if (id === 'open-portal') openPortal(dockerTopology.wta.port);
    else if (id === 'update-wsh') tools.openWshTools(dockerTopology.wsh.container, 'update');
  };

  return (
    <div className="flex flex-col h-full w-full bg-background overflow-hidden select-none">
      <WinthorHeader
        daemonStatus={showsEnv(view, 'docker') ? data.daemonStatus : null}
        isLoading={local.loading || data.isLoading}
        onRefreshData={() => void refreshData()}
        onOpenTour={tour.open}
        copyWslIp={wsl.copyWslIp}
        wslIpFeedback={wsl.wslIpFeedback}
      />

      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden pb-8">
        <WinthorEnvChoice view={view} onChange={setView} summaries={summaries} onOpenManual={(kind) => setManual({ kind })} />

        {[localActions.progress, sequence.sequenceProgress].map(
          (progress, i) =>
            progress.running && (
              <ContainersSequenceBanner key={i} currentName={progress.currentName} index={progress.index} total={progress.total} waitingSeconds={progress.waitingSeconds} message={progress.message} />
            )
        )}

        {view && (
          <div className={`mx-7 mt-5 grid grid-cols-1 gap-6 items-start ${view === 'both' ? 'xl:grid-cols-2' : ''}`}>
            {showsEnv(view, 'local') && (
              <LocalEnvPanel
                local={local}
                actions={localActions}
                topology={localTopology}
                guide={localGuide}
                onGuideAction={onLocalGuideAction}
                onOpenAssistant={() => setLocalAssistantOpen(true)}
                onOpenWshTools={(tab) => tools.openWshTools(null, tab)}
                copyFeedback={logs.copyFeedback}
                onCopyText={(text, key) => logs.copyToClipboard(text, key)}
              />
            )}
            {showsEnv(view, 'docker') && (
              <DockerEnvPanel
                data={data}
                wsl={wsl}
                logs={logs}
                tools={tools}
                activeEnv={activeEnv}
                topology={dockerTopology}
                guide={dockerGuide}
                firstLoad={firstLoad}
                nothingHere={noWinthorDistro}
                sequenceRunning={sequence.sequenceProgress.running}
                onStart={() => void startStack()}
                onGuideAction={onDockerGuideAction}
                onOpenAssistant={() => infr.openInfrModal()}
                onOpenFirstSteps={() => infr.openInfrModal('firstSteps')}
                onOpenSnapshots={snapshots.openSnapshotsModal}
              />
            )}
          </div>
        )}
      </div>

      <LocalWinthorAssistantModal open={localAssistantOpen} onClose={() => setLocalAssistantOpen(false)} local={local} onOpenManual={(section) => setManual({ kind: 'local', section })} />
      <WinthorManualModal manual={manual} onClose={() => setManual(null)} />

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
