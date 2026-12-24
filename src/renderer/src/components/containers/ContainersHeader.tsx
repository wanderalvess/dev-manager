import React from 'react';
import { RefreshCw } from 'lucide-react';
import type { DockerDaemonStatus, WslDistroInfo } from '../../../../shared/types';
import type { SequenceProgress } from '../../hooks/containers/useContainerSequenceProgress';
import { getAppPage } from '../../utils/appPages';
import { IconButton } from '../ui/IconButton';
import { PageHeader } from '../ui/PageHeader';
import { ContainersRuntimeControls } from './header/ContainersRuntimeControls';
import { ContainersSequenceBanner } from './header/ContainersSequenceBanner';
import { ContainersDaemonAlert } from './header/ContainersDaemonAlert';
import { DockerRuntimeStatus } from './header/DockerRuntimeStatus';

export interface ContainersHeaderProps {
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
  sequenceProgress: SequenceProgress;
  isLoading: boolean;
  onRefreshData: () => void;
  onOpenTour: () => void;
  copyWslIp: (text: string, key: string) => void;
  wslIpFeedback: string | null;
}

export const ContainersHeader: React.FC<ContainersHeaderProps> = (p) => (
  <>
    <PageHeader
      page="containers"
      tourId="page-header"
      onOpenTour={p.onOpenTour}
      status={<DockerRuntimeStatus daemonStatus={p.daemonStatus} copyWslIp={p.copyWslIp} wslIpFeedback={p.wslIpFeedback} />}
      description={
        <>
          Containers do Docker escolhido em Runtime. Para criar e atualizar banco, WTA e WSH, use a tela{' '}
          <strong className="text-foreground">{getAppPage('winthor').label}</strong>.
        </>
      }
      actions={
        <>
          <ContainersRuntimeControls
            selectedDistro={p.selectedDistro}
            availableDistros={p.availableDistros}
            isSwitchingDistro={p.isSwitchingDistro}
            isOpeningWslTerminal={p.isOpeningWslTerminal}
            isTerminatingDistro={p.isTerminatingDistro}
            onSelectDistro={p.onSelectDistro}
            onOpenWslTerminal={p.onOpenWslTerminal}
            onTerminateDistro={p.onTerminateDistro}
          />
          <IconButton
            label="Atualizar lista de containers"
            icon={<RefreshCw className={`w-4 h-4 ${p.isLoading ? 'animate-spin text-primary' : ''}`} />}
            onClick={p.onRefreshData}
            disabled={p.isLoading}
          />
        </>
      }
    />

    {p.sequenceProgress.running && <ContainersSequenceBanner progress={p.sequenceProgress} />}

    {p.daemonStatus && !p.daemonStatus.running && (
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
