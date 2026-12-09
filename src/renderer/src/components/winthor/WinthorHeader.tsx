import React from 'react';
import { Archive, Play, RefreshCw, RotateCw, Sliders, Square } from 'lucide-react';
import type { DockerDaemonStatus, WslDistroInfo } from '../../../../shared/types';
import { ContainersHeaderTitle } from '../containers/header/ContainersHeaderTitle';
import { ContainersRuntimeControls } from '../containers/header/ContainersRuntimeControls';
import { ContainersSequenceBanner } from '../containers/header/ContainersSequenceBanner';
import { ContainersDaemonAlert } from '../containers/header/ContainersDaemonAlert';
import { WinthorActiveEnv } from './WinthorActiveEnv';
import type { ActiveEnvironmentState } from '../../hooks/containers/useActiveEnvironment';
import type { LocalWinthorState } from '../../hooks/containers/useLocalWinthor';

interface WinthorHeaderProps {
  daemonStatus: DockerDaemonStatus | null;
  selectedDistro: string;
  availableDistros: WslDistroInfo[];
  isSwitchingDistro: boolean;
  isOpeningWslTerminal: boolean;
  isTerminatingDistro: boolean;
  onSelectDistro: (distro: string) => void;
  onOpenWslTerminal: (distro?: string) => void;
  onTerminateDistro: (distro?: string) => void;
  onStartDockerDaemon: (distro?: string) => void;
  isStartingDaemon: boolean;
  sequenceProgress: {
    running: boolean;
    currentName?: string;
    index?: number;
    total?: number;
    waitingSeconds?: number;
    message?: string;
  };
  containersCount: number;
  onStartWinThorSequence: () => void;
  onOpenSnapshotsModal: () => void;
  onOpenInfrModal: () => void;
  isLoading: boolean;
  onRefreshData: () => void;
  onOpenTour: () => void;
  copyWslIp: (text: string, key: string) => void;
  wslIpFeedback: string | null;
  activeEnv: ActiveEnvironmentState;
  local: LocalWinthorState;
  onStopLocal: () => void;
}

const SECONDARY_BTN =
  'flex items-center space-x-1.5 px-3 h-10 bg-card hover:bg-muted border border-border text-foreground rounded-[10px] text-sm font-medium transition-colors cursor-pointer';

/** Cabeçalho da tela Ambiente WinThor: runtime WSL, subir a stack, snapshots e assistente do ambiente. */
export const WinthorHeader: React.FC<WinthorHeaderProps> = (p) => (
  <>
    <header
      className="px-4 md:px-5 pt-3 md:pt-4 pb-3 flex flex-wrap items-end justify-between gap-4 shrink-0"
      data-tour="winthor-header"
    >
      <ContainersHeaderTitle
        daemonStatus={p.local.selected ? null : p.daemonStatus}
        onOpenTour={p.onOpenTour}
        copyWslIp={p.copyWslIp}
        wslIpFeedback={p.wslIpFeedback}
        title="Ambiente WinThor"
        subtitle="Banco Oracle, WTA e WSH rodando em containers no WSL: veja o estado, ligue e atualize aqui"
      />

      <div className="flex flex-wrap items-center gap-3">
        {/* Runtime (distro do WSL) e backups da distro só existem para os ambientes de container */}
        {!p.local.selected && (
          <ContainersRuntimeControls
            selectedDistro={p.selectedDistro}
            availableDistros={p.availableDistros}
            isSwitchingDistro={p.isSwitchingDistro}
            isOpeningWslTerminal={p.isOpeningWslTerminal}
            isTerminatingDistro={p.isTerminatingDistro}
            onSelectDistro={p.onSelectDistro}
            onOpenWslTerminal={p.onOpenWslTerminal}
            onTerminateDistro={p.onTerminateDistro}
            environments={[]}
            selectedEnvId=""
            onSelectEnvId={() => undefined}
            onStartEnvironment={() => undefined}
            onDeleteEnvironmentClick={() => undefined}
            sequenceRunning={p.sequenceProgress.running}
          />
        )}

        <WinthorActiveEnv env={p.activeEnv} local={p.local} />

        <div className="flex items-center gap-2" data-tour="winthor-actions">
          <button
            onClick={p.onStartWinThorSequence}
            disabled={p.sequenceProgress.running || (!p.local.selected && p.containersCount === 0)}
            title={p.local.selected ? 'Liga os serviços do Windows na ordem: banco Oracle, WTA (espera o portal responder) e WSH. O Hub precisa estar aberto como administrador' : p.containersCount === 0 ? 'Ainda não há containers: crie o ambiente primeiro (Assistente do ambiente)' : 'Liga o banco Oracle, espera ficar pronto, liga o WTA e por fim o WSH, nessa ordem'}
            className="flex items-center space-x-1.5 px-4 h-10 bg-primary hover:bg-primary/90 text-primary-foreground rounded-[10px] text-sm font-medium transition-colors disabled:opacity-50 cursor-pointer"
          >
            {p.sequenceProgress.running ? (
              <RotateCw className="w-4 h-4 animate-spin" />
            ) : (
              <Play className="w-4 h-4 fill-current" />
            )}
            <span>Subir WinThor</span>
          </button>

          {p.local.selected && (
            <button
              onClick={p.onStopLocal}
              disabled={p.sequenceProgress.running}
              title="Para o WSH e depois o WTA (pede confirmação). O banco Oracle continua ligado"
              className={SECONDARY_BTN}
            >
              <Square className="w-4 h-4 text-muted-foreground" />
              <span className="hidden lg:inline">Parar</span>
            </button>
          )}

          {!p.local.selected && (
            <button
              onClick={p.onOpenSnapshotsModal}
              title="Backup da distro do WSL em arquivo .tar: exportar, importar ou remover (para guardar ou levar o ambiente para outra máquina)"
              className={SECONDARY_BTN}
            >
              <Archive className="w-4 h-4 text-muted-foreground" />
              <span className="hidden lg:inline">Backups da distro</span>
            </button>
          )}

          <button
            onClick={p.onOpenInfrModal}
            title={p.local.selected ? 'Confere o que está instalado neste Windows (banco, WTA e WSH), o que falta e como atualizar o WSH' : 'Cria ou conserta o ambiente passo a passo: banco Oracle, WTA e WSH (também troca de versão do WinThor)'}
            className={SECONDARY_BTN}
          >
            <Sliders className="w-4 h-4 text-muted-foreground" />
            <span className="hidden lg:inline">Assistente do ambiente</span>
          </button>

          <button
            onClick={p.onRefreshData}
            disabled={p.isLoading}
            title="Atualizar status" aria-label="Atualizar status"
            className="h-10 w-10 flex items-center justify-center bg-card hover:bg-muted border border-border text-muted-foreground hover:text-foreground rounded-[10px] transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${p.isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>
    </header>

    {p.sequenceProgress.running && (
      <ContainersSequenceBanner
        currentName={p.sequenceProgress.currentName}
        index={p.sequenceProgress.index}
        total={p.sequenceProgress.total}
        waitingSeconds={p.sequenceProgress.waitingSeconds}
        message={p.sequenceProgress.message}
      />
    )}

    {!p.local.selected && p.daemonStatus && !p.daemonStatus.running && (
      <ContainersDaemonAlert
        daemonStatus={p.daemonStatus}
        selectedDistro={p.selectedDistro}
        isStartingDaemon={p.isStartingDaemon}
        onStartDockerDaemon={p.onStartDockerDaemon}
        onOpenWslTerminal={p.onOpenWslTerminal}
        onRefreshData={p.onRefreshData}
      />
    )}
  </>
);
