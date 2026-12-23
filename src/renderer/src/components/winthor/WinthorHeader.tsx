import React from 'react';
import { RefreshCw } from 'lucide-react';
import type { DockerDaemonStatus } from '../../../../shared/types';
import { ContainersHeaderTitle } from '../containers/header/ContainersHeaderTitle';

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
  <header className="px-7 pt-3 md:pt-4 pb-3 flex flex-wrap items-end justify-between gap-4 shrink-0" data-tour="winthor-header">
    <ContainersHeaderTitle
      daemonStatus={p.daemonStatus}
      onOpenTour={p.onOpenTour}
      copyWslIp={p.copyWslIp}
      wslIpFeedback={p.wslIpFeedback}
      title="Ambiente WinThor"
      subtitle="Escolha o ambiente local (Windows), o de containers (Docker) ou os dois, e veja, ligue, instale e atualize banco, WTA e WSH"
    />
    <button
      onClick={p.onRefreshData}
      disabled={p.isLoading}
      title="Atualizar status" aria-label="Atualizar status"
      className="h-10 w-10 flex items-center justify-center bg-card hover:bg-muted border border-border text-muted-foreground hover:text-foreground rounded-[10px] transition-colors disabled:opacity-50 cursor-pointer"
    >
      <RefreshCw className={`w-4 h-4 ${p.isLoading ? 'animate-spin' : ''}`} />
    </button>
  </header>
);
