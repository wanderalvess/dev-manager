import React from 'react';
import { RefreshCw } from 'lucide-react';
import type { DockerDaemonStatus } from '../../../../shared/types';
import { DockerRuntimeStatus } from '../containers/header/DockerRuntimeStatus';
import { IconButton } from '../ui/IconButton';
import { PageHeader } from '../ui/PageHeader';

interface WinthorHeaderProps {
  /** null com só o ambiente local à vista: o selo do Docker não diz nada sobre ele */
  daemonStatus: DockerDaemonStatus | null;
  isLoading: boolean;
  onRefreshData: () => void;
  onOpenTour: () => void;
  copyWslIp: (text: string, key: string) => void;
  wslIpFeedback: string | null;
}

/** Cabeçalho da tela Ambiente WinThor. As ações ficam no painel de cada ambiente (Local ou Docker). */
export const WinthorHeader: React.FC<WinthorHeaderProps> = (p) => (
  <PageHeader
    page="winthor"
    tourId="winthor-header"
    onOpenTour={p.onOpenTour}
    status={<DockerRuntimeStatus daemonStatus={p.daemonStatus} copyWslIp={p.copyWslIp} wslIpFeedback={p.wslIpFeedback} />}
    description="Banco Oracle, WTA e WSH: instale, ligue e atualize no Windows ou em containers."
    actions={
      <IconButton
        label="Atualizar status"
        icon={<RefreshCw className={`w-4 h-4 ${p.isLoading ? 'animate-spin text-primary' : ''}`} />}
        onClick={p.onRefreshData}
        disabled={p.isLoading}
      />
    }
  />
);
