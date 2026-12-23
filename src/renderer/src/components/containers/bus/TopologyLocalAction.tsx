import React from 'react';
import { Play, Square } from 'lucide-react';
import type { StackTopologyNode } from '../../../utils/dockerContainerUtils';
import type { LocalRole } from '../../../utils/localWinthorActions';

export interface TopologyLocalActions {
  /** Uma sequência já está rodando: os botões ficam desabilitados */
  busy: boolean;
  start: (role: LocalRole) => void;
  stop: (role: LocalRole) => void;
}

/** Ligar ou parar o serviço do Windows de um cartão (só no ambiente local, e só para o que está instalado). */
export const TopologyLocalAction: React.FC<{ node: StackTopologyNode; role: LocalRole; actions?: TopologyLocalActions }> = ({ node, role, actions }) => {
  if (!actions || node.container || !node.exists || node.external) return null;
  const Icon = node.running ? Square : Play;
  return (
    <button
      type="button"
      disabled={actions.busy}
      onClick={() => (node.running ? actions.stop(role) : actions.start(role))}
      title={node.running ? 'Para o serviço do Windows (pede confirmação)' : 'Liga o serviço do Windows (o Hub precisa estar aberto como administrador)'}
      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-border bg-card hover:bg-muted text-[13px] font-medium text-foreground cursor-pointer transition disabled:opacity-50 disabled:cursor-default"
    >
      <Icon className="w-3 h-3" />
      {node.running ? 'Parar' : 'Ligar'}
    </button>
  );
};
