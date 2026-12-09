import React from 'react';
import { ScrollText } from 'lucide-react';
import type { DockerContainerInfo } from '../../../../../shared/types';

/** "Logs" do cartão: abre os logs do container aqui mesmo, sem ir até a tela Containers. Só para o que é container. */
export const TopologyLogsLink: React.FC<{ container: DockerContainerInfo | null; onOpenLogs?: (container: DockerContainerInfo) => void }> = ({ container, onOpenLogs }) => {
  if (!container || !onOpenLogs) return null;
  return (
    <button
      type="button"
      onClick={() => onOpenLogs(container)}
      title="Ver os logs deste container (os mesmos da tela Containers)"
      className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground hover:underline cursor-pointer font-medium"
    >
      <ScrollText className="w-3 h-3" /> Logs
    </button>
  );
};
