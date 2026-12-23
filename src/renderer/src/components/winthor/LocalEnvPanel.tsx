import React from 'react';
import { Play, RotateCw, Sliders, Square } from 'lucide-react';
import type { LocalWinthorState } from '../../hooks/containers/useLocalWinthor';
import type { LocalWinthorActions } from '../../hooks/containers/useLocalWinthorActions';
import type { StackTopology } from '../../utils/dockerContainerUtils';
import type { GuideActionId, WinthorGuide as Guide } from '../../utils/winthorGuide';
import type { WshUtilsTab } from '../../utils/wshUtilsModalUtils';
import { ContainerTopologyBus } from '../containers/topology/ContainerTopologyBus';
import { ENV_BTN, ENV_PRIMARY, WinthorEnvPanel } from './WinthorEnvPanel';
import { WinthorGuide } from './WinthorGuide';

interface LocalEnvPanelProps {
  local: LocalWinthorState;
  actions: LocalWinthorActions;
  topology: StackTopology;
  guide: Guide;
  onGuideAction: (id: GuideActionId) => void;
  onOpenAssistant: () => void;
  onOpenWshTools: (tab?: WshUtilsTab) => void;
  copyFeedback: string | null;
  onCopyText: (text: string, key: string) => void;
}

const nothing = () => undefined;

/** Ambiente instalado no Windows: ligar e parar os serviços, o próximo passo e o estado de cada peça. */
export const LocalEnvPanel: React.FC<LocalEnvPanelProps> = ({ local, actions, topology, guide, onGuideAction, onOpenAssistant, onOpenWshTools, copyFeedback, onCopyText }) => {
  const running = actions.progress.running;
  const installed = topology.wta.exists || topology.wsh.exists || (topology.oracle.exists && !topology.oracle.external);
  // Quando o próximo passo já é subir, o botão está no aviso logo abaixo
  const showStart = installed && guide.primary?.id !== 'start-stack' && guide.status !== 'running';
  return (
    <WinthorEnvPanel
      title="Ambiente local (Windows)"
      actions={
        <>
          <button type="button" onClick={onOpenAssistant} title="Confere o que está instalado neste Windows, instala o WTA e o WSH e diz o que falta" className={ENV_BTN}>
            <Sliders className="w-4 h-4 text-muted-foreground" /> Assistente do ambiente
          </button>
          {(topology.wta.running || topology.wsh.running) && (
            <button type="button" onClick={() => void actions.stopAll()} disabled={running} title="Para o WSH e depois o WTA (pede confirmação). O banco continua ligado" className={ENV_BTN}>
              <Square className="w-4 h-4 text-muted-foreground" /> Parar
            </button>
          )}
          {showStart && (
            <button type="button" onClick={() => void actions.startAll()} disabled={running} title="Liga os serviços do Windows na ordem: banco, WTA (espera o portal responder) e WSH. O Hub precisa estar aberto como administrador" className={ENV_PRIMARY}>
              {running ? <RotateCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />} Subir WinThor
            </button>
          )}
        </>
      }
    >
      {!local.status && !local.error ? (
        <p className="text-xs text-muted-foreground" role="status">Lendo os serviços do Windows…</p>
      ) : (
        <WinthorGuide guide={guide} onAction={onGuideAction} />
      )}
      <ContainerTopologyBus
        stackTopology={topology}
        daemonStatus={null}
        onOpenWslTerminal={nothing}
        onOpenOracleTools={nothing}
        onOpenWtaTools={nothing}
        onOpenWshTools={(_c, tab) => onOpenWshTools(tab)}
        copyFeedback={copyFeedback}
        onCopyText={onCopyText}
        containers={[]}
        local={{ supported: local.status?.supported ?? false }}
        localActions={{ busy: running, start: (role) => void actions.startRole(role), stop: (role) => void actions.stopRole(role) }}
      />
    </WinthorEnvPanel>
  );
};
