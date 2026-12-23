import React from 'react';
import { Archive, Play, RotateCw, Sliders } from 'lucide-react';
import type { ActiveEnvironmentState } from '../../hooks/containers/useActiveEnvironment';
import type { ContainerLogsState } from '../../hooks/containers/useContainerLogs';
import type { ContainerToolModalsState } from '../../hooks/containers/useContainerToolModals';
import type { DockerDataState } from '../../hooks/containers/useDockerData';
import type { WslDistroControlsState } from '../../hooks/containers/useWslDistroControls';
import type { StackTopology } from '../../utils/dockerContainerUtils';
import type { GuideActionId, WinthorGuide as Guide } from '../../utils/winthorGuide';
import { ContainersDaemonAlert } from '../containers/header/ContainersDaemonAlert';
import { ContainersRuntimeControls } from '../containers/header/ContainersRuntimeControls';
import { ContainerTopologyBus } from '../containers/topology/ContainerTopologyBus';
import { WinthorActiveEnv, WinthorActiveEnvMessage } from './WinthorActiveEnv';
import { WinthorEmptyState } from './WinthorEmptyState';
import { ENV_BTN, ENV_PRIMARY, WinthorEnvPanel } from './WinthorEnvPanel';
import { WinthorGuide } from './WinthorGuide';

interface DockerEnvPanelProps {
  data: DockerDataState;
  wsl: WslDistroControlsState;
  logs: ContainerLogsState;
  tools: ContainerToolModalsState;
  activeEnv: ActiveEnvironmentState;
  topology: StackTopology;
  guide: Guide;
  firstLoad: boolean;
  /** Nenhuma distro do WinThor nem containers: o painel vira o ponto de partida do zero */
  nothingHere: boolean;
  sequenceRunning: boolean;
  onStart: () => void;
  onGuideAction: (id: GuideActionId, value?: string) => void;
  onOpenAssistant: () => void;
  onOpenFirstSteps: () => void;
  onOpenSnapshots: () => void;
}

const nothing = () => undefined;

/** Ambiente em containers no WSL: a distro e a versão em uso, subir a sequência, o próximo passo e o estado das peças. */
export const DockerEnvPanel: React.FC<DockerEnvPanelProps> = (p) => {
  const { data, wsl, logs, tools } = p;
  if (p.nothingHere) {
    return (
      <WinthorEnvPanel title="Ambiente Docker" actions={null}>
        <WinthorEmptyState hasWsl={data.availableDistros.length > 0} onStart={p.onOpenFirstSteps} onOpenSnapshots={p.onOpenSnapshots} />
      </WinthorEnvPanel>
    );
  }
  return (
    <WinthorEnvPanel
      title="Ambiente Docker"
      actions={
        <>
          <ContainersRuntimeControls
            selectedDistro={data.selectedDistro}
            availableDistros={data.availableDistros}
            isSwitchingDistro={wsl.isSwitchingDistro}
            isOpeningWslTerminal={wsl.isOpeningWslTerminal}
            isTerminatingDistro={wsl.isTerminatingDistro}
            onSelectDistro={wsl.handleSelectDistro}
            onOpenWslTerminal={wsl.handleOpenWslTerminal}
            onTerminateDistro={wsl.handleTerminateDistro}
            environments={[]}
            selectedEnvId=""
            onSelectEnvId={nothing}
            onStartEnvironment={nothing}
            onDeleteEnvironmentClick={nothing}
            sequenceRunning={p.sequenceRunning}
          />
          <WinthorActiveEnv env={p.activeEnv} />
          <button type="button" onClick={p.onOpenSnapshots} title="Backup da distro do WSL em arquivo .tar: exportar, importar ou remover (para guardar ou levar o ambiente para outra máquina)" className={ENV_BTN}>
            <Archive className="w-4 h-4 text-muted-foreground" /> Backups da distro
          </button>
          <button type="button" onClick={p.onOpenAssistant} title="Cria, confere ou conserta o ambiente passo a passo: banco Oracle, WTA e WSH (também troca de versão do WinThor)" className={ENV_BTN}>
            <Sliders className="w-4 h-4 text-muted-foreground" /> Assistente do ambiente
          </button>
{/* Quando o próximo passo já é subir, o botão está no aviso logo abaixo */}
          {p.guide.primary?.id !== 'start-stack' && (
          <button
            type="button"
            onClick={p.onStart}
            disabled={p.sequenceRunning || data.containers.length === 0}
            title={data.containers.length === 0 ? 'Ainda não há containers: crie o ambiente primeiro no Assistente do ambiente' : 'Liga o banco Oracle, espera ficar pronto, liga o WTA e por fim o WSH, nessa ordem'}
            className={ENV_PRIMARY}
          >
            {p.sequenceRunning ? <RotateCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />} Subir WinThor
          </button>
          )}
        </>
      }
    >
      <WinthorActiveEnvMessage env={p.activeEnv} />
      {data.daemonStatus && !data.daemonStatus.running && (
        <ContainersDaemonAlert
          daemonStatus={data.daemonStatus}
          selectedDistro={data.selectedDistro}
          isStartingDaemon={wsl.isStartingDaemon}
          onStartDockerDaemon={wsl.handleStartDockerDaemon}
          onOpenWslTerminal={wsl.handleOpenWslTerminal}
          onRefreshData={data.loadDockerData}
        />
      )}
      {p.firstLoad ? (
        <p className="text-xs text-muted-foreground" role="status">Lendo o estado do Docker e dos containers… (pode levar alguns segundos)</p>
      ) : (
        <WinthorGuide guide={p.guide} onAction={p.onGuideAction} />
      )}
      <ContainerTopologyBus
        stackTopology={p.topology}
        selectedDistro={data.selectedDistro}
        daemonStatus={data.daemonStatus}
        onOpenWslTerminal={() => wsl.handleOpenWslTerminal()}
        onOpenOracleTools={tools.openOracleTools}
        onOpenWtaTools={tools.openWtaTools}
        onOpenWshTools={(c, tab) => tools.openWshTools(c, tab)}
        copyFeedback={logs.copyFeedback}
        onCopyText={(text, key) => logs.copyToClipboard(text, key)}
        containers={data.containers}
        onOpenLogs={(c) => void logs.handleOpenLogs(c)}
        emptyState={p.firstLoad ? undefined : { onCreate: p.guide.status === 'not-created' ? p.onOpenAssistant : undefined }}
      />
    </WinthorEnvPanel>
  );
};
