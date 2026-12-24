import React from 'react';
import { AlertCircle, Copy, Network } from 'lucide-react';
import type { DockerDaemonStatus } from '../../../../../shared/types';
import { containersHeaderRuntimeLabel } from '../../../utils/containersHeaderLabels';

interface DockerRuntimeStatusProps {
  daemonStatus: DockerDaemonStatus | null;
  copyWslIp: (text: string, key: string) => void;
  wslIpFeedback: string | null;
}

/** Selo ao lado do nome da tela: qual Docker está em uso (e o IP do WSL, para copiar) ou que ele está parado. */
export const DockerRuntimeStatus: React.FC<DockerRuntimeStatusProps> = ({ daemonStatus, copyWslIp, wslIpFeedback }) => {
  if (!daemonStatus) return null;
  if (!daemonStatus.running) {
    return (
      <span className="shrink-0 text-xs px-2.5 py-0.5 rounded-full font-medium bg-danger/10 text-danger flex items-center gap-1.5">
        <AlertCircle className="w-3.5 h-3.5" /> Docker parado
      </span>
    );
  }
  return (
    <span className="flex items-center gap-2 flex-wrap">
      <span className="text-xs px-2.5 py-0.5 rounded-full font-medium bg-success/10 text-success flex items-center gap-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-success" />
        {containersHeaderRuntimeLabel(daemonStatus)}
      </span>
      {daemonStatus.wslIp && (
        <button
          type="button"
          onClick={() => copyWslIp(daemonStatus.wslIp!, 'wsl-ip')}
          title="Copiar o IP do WSL"
          aria-label={`Copiar o IP do WSL ${daemonStatus.wslIp}`}
          className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-muted hover:bg-muted/70 text-foreground text-xs font-mono transition cursor-pointer"
        >
          <Network className="w-3 h-3 text-muted-foreground" />
          <span>{daemonStatus.wslIp}</span>
          <Copy className="w-3 h-3 text-muted-foreground" />
          {wslIpFeedback === 'wsl-ip' && <span className="font-sans font-medium text-success ml-0.5">Copiado</span>}
        </button>
      )}
    </span>
  );
};
