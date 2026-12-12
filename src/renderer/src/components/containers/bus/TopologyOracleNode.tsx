import React from 'react';
import { Database } from 'lucide-react';
import type { DockerContainerInfo } from '../../../../../shared/types';
import { getOracleTnsConfig, type StackTopologyNode } from '../../../utils/dockerContainerUtils';
import { TopologyNodeBadge } from './TopologyNodeBadge';
import { TopologyLogsLink } from './TopologyLogsLink';
import { TopologyLocalAction, type TopologyLocalActions } from './TopologyLocalAction';

interface TopologyOracleNodeProps {
  node: StackTopologyNode;
  copyFeedback: string | null;
  onCopyText: (text: string, key: string) => void;
  onOpenOracleTools: (container: DockerContainerInfo) => void;
  localActions?: TopologyLocalActions;
  onOpenLogs?: (container: DockerContainerInfo) => void;
}

/** Nó 2: banco Oracle. */
export const TopologyOracleNode: React.FC<TopologyOracleNodeProps> = ({
  node,
  copyFeedback,
  onCopyText,
  onOpenOracleTools,
  localActions,
  onOpenLogs
}) => (
  <div
    className={`bg-card border rounded-xl p-3.5 flex flex-col justify-between space-y-2 relative transition ${
      node.running
        ? 'border-border hover:border-primary/40 shadow-xs'
        : 'border-border/80 opacity-75 hover:opacity-100'
    }`}
  >
    <div className="flex items-start justify-between gap-1">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-[10px] bg-muted flex items-center justify-center text-muted-foreground shrink-0">
          <Database className="w-3.5 h-3.5" />
        </div>
        <div>
          <div className="text-[13px] text-muted-foreground">
            Banco Oracle
          </div>
          <div className="text-sm font-semibold text-foreground font-mono truncate max-w-[120px]" title={node.name}>{node.name}</div>
        </div>
      </div>
      <TopologyNodeBadge node={node} runningLabel={`:${node.port}`} />
    </div>

    <div className="pt-1 flex items-center justify-between gap-1 text-[13px]">
      {/* O TNS gerado é o do banco em container; o banco local já está no tnsnames.ora da máquina */}
      {!node.hint && (
        <button
          type="button"
          onClick={() => {
            onCopyText(getOracleTnsConfig(node.port), 'topo-tns');
          }}
          className="px-2.5 py-1 bg-card hover:bg-muted text-foreground rounded-lg border border-border font-medium cursor-pointer transition"
        >
          {copyFeedback === 'topo-tns' ? 'Copiado!' : 'Copiar TNS'}
        </button>
      )}
      <TopologyLogsLink container={node.container} onOpenLogs={onOpenLogs} />
      <TopologyLocalAction node={node} role="oracle" actions={localActions} />
      {!node.container && node.hint && <span className="text-muted-foreground truncate" title={node.hint}>{node.hint}</span>}
      {node.container && (
        <button
          type="button"
          onClick={() => onOpenOracleTools(node.container!)}
          className="text-muted-foreground hover:text-foreground hover:underline cursor-pointer font-medium"
        >
          Ferramentas
        </button>
      )}
    </div>
  </div>
);
