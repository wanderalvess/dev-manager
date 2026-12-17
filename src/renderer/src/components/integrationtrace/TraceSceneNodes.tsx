import React from 'react';
import { Cloud, Database, Monitor, Store, Workflow, type LucideIcon } from 'lucide-react';
import {
  NODE_STEPS,
  SCENE,
  STEP_POSITIONS,
  nodeStatus,
  SCENE_STATUS_LABELS,
  sceneStatus,
  type AnimEndpoint,
  type SceneNodeKey,
  type SceneStatus,
  type TimelineFrame,
  type TraceAnimationModel
} from '../../utils/traceAnimationModel';
import { TraceStatusGlyph } from './TraceStatusGlyph';

// Literais completos para o scanner do Tailwind
const BORDER: Record<SceneStatus, string> = {
  ok: 'border-success',
  failed: 'border-danger',
  pending: 'border-warning',
  unknown: 'border-border',
  skipped: 'border-border',
  unreached: 'border-border'
};

/** Faixa no topo do cartão do sistema com o pior status provado dele. */
const ACCENT: Record<SceneStatus, string> = {
  ok: 'border-t-success',
  failed: 'border-t-danger',
  pending: 'border-t-warning',
  unknown: 'border-t-muted-foreground',
  skipped: 'border-t-muted-foreground',
  unreached: 'border-t-border'
};

/** Fundo do ícone (sistema ou loja), tingido pelo status. */
const ICON_TINT: Record<SceneStatus, string> = {
  ok: 'bg-success/15 text-success',
  failed: 'bg-danger/15 text-danger',
  pending: 'bg-warning/15 text-warning',
  unknown: 'bg-muted text-muted-foreground',
  skipped: 'bg-muted text-muted-foreground',
  unreached: 'bg-muted text-muted-foreground'
};

/** Ícone pelo nome do sistema: o perfil de recebimento troca WinThor e PDVSync de lugar. */
const SYSTEM_ICONS: Record<string, LucideIcon> = { WinThor: Database, WSH: Workflow, PDVSync: Cloud };

// Posições dos três sistemas; o nome de cada um vem do perfil (envio ou recebimento)
const NODES: { key: SceneNodeKey; x: number }[] = [
  { key: 'winthor', x: STEP_POSITIONS[0].x },
  { key: 'wsh', x: STEP_POSITIONS[2].x },
  { key: 'pdvsync', x: STEP_POSITIONS[4].x }
];

interface NodesProps {
  model: TraceAnimationModel;
  frame: TimelineFrame;
}

/** Os três sistemas, cada um com os passos que acontecem dentro dele como chips com nome e ícone. */
export const TraceSceneNodes: React.FC<NodesProps> = ({ model, frame }) => {
  const current = model.steps[frame.index];
  return (
    <>
      {NODES.map((node) => {
        const nodeLabel = model.profile.nodeLabels[node.key];
        const status = nodeStatus(model, frame, node.key);
        const active = !frame.done && current && NODE_STEPS[node.key].includes(current.id as never);
        const dimmed = frame.done && status === 'unreached';
        const Icon = SYSTEM_ICONS[nodeLabel] ?? Workflow;
        return (
          <div
            key={node.key}
            role="group"
            aria-label={nodeLabel}
            className={`absolute -translate-y-1/2 bg-card rounded-xl border-[1.5px] border-t-[3px] px-3 pt-2 pb-2.5 flex flex-col gap-2 transition-[border-color,box-shadow] duration-300 ${ACCENT[status]} ${
              active ? 'border-x-primary border-b-primary shadow-[0_0_0_4px_hsl(var(--primary)/0.15)]' : status === 'failed' ? 'border-x-danger border-b-danger' : 'border-x-border border-b-border shadow-sm'
            } ${dimmed ? 'text-muted-foreground opacity-80' : 'text-foreground'}`}
            style={{ left: node.x - SCENE.nodeWidth / 2, top: SCENE.nodeY, width: SCENE.nodeWidth }}
          >
            <span className="flex items-center gap-2">
              <span className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 transition-colors ${active ? 'bg-primary/15 text-primary' : ICON_TINT[status]}`}>
                <Icon className="w-3.5 h-3.5" />
              </span>
              <span className="text-sm font-semibold leading-tight truncate">{nodeLabel}</span>
            </span>
            <ul className="flex flex-col gap-1">
              {NODE_STEPS[node.key].map((id) => {
                const index = model.steps.findIndex((step) => step.id === id);
                const stepStatus = sceneStatus(model, frame, index);
                const label = model.steps[index]?.shortLabel ?? id;
                return (
                  <li
                    key={id}
                    aria-label={`${label}: ${SCENE_STATUS_LABELS[stepStatus]}`}
                    className={`flex items-center gap-1.5 text-xs ${
                      stepStatus === 'failed' ? 'text-danger font-semibold' : stepStatus === 'unreached' ? 'text-muted-foreground' : ''
                    }`}
                  >
                    <TraceStatusGlyph status={stepStatus} />
                    <span className="truncate" title={label}>
                      {label}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </>
  );
};

const STORE_SUBLABELS: Record<SceneStatus, string> = {
  ok: 'baixou',
  failed: 'com erro',
  pending: 'baixando',
  unknown: 'sem evidência',
  skipped: 'pulado',
  unreached: 'aguardando'
};

interface StoresProps {
  endpoints: AnimEndpoint[];
  arrivalShown: boolean;
  height: number;
  selectedKey: string | null;
  onSelect: (key: string) => void;
}

/** As lojas (ou o PDV), botões de verdade para o teclado alcançar, com o status provado pelo PDVSync. */
export const TraceSceneStores: React.FC<StoresProps> = ({ endpoints, arrivalShown, height, selectedKey, onSelect }) => (
  <>
    {endpoints.map((endpoint) => {
      const status: SceneStatus = arrivalShown ? endpoint.status : 'unreached';
      const selected = selectedKey === endpoint.key;
      const Icon = endpoint.label === 'PDV' ? Monitor : endpoint.label === 'Retaguarda' ? Database : Store;
      const iconBox = height >= 40 ? 'w-7 h-7' : 'w-5 h-5';
      return (
        <button
          key={endpoint.key}
          type="button"
          aria-pressed={selected}
          aria-label={`${endpoint.label}: ${SCENE_STATUS_LABELS[status]}`}
          onClick={() => onSelect(endpoint.key)}
          className={`absolute -translate-y-1/2 bg-card hover:bg-muted/40 rounded-[10px] border-[1.5px] px-2 flex items-center gap-2 text-left text-xs font-medium cursor-pointer shadow-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-card ${
            BORDER[status]
          } ${selected ? 'ring-2 ring-primary/60' : ''} ${status === 'unreached' ? 'text-muted-foreground' : 'text-foreground'}`}
          style={{ left: SCENE.endpointX, top: endpoint.y, width: SCENE.endpointWidth, height }}
        >
          <span className={`relative ${iconBox} rounded-md flex items-center justify-center shrink-0 ${ICON_TINT[status]}`}>
            <Icon className={height >= 40 ? 'w-4 h-4' : 'w-3 h-3'} />
            <span className="absolute -bottom-1 -right-1 rounded-full bg-card p-px">
              <TraceStatusGlyph status={status} size={11} />
            </span>
          </span>
          <span className="flex flex-col leading-tight min-w-0">
            <span className="truncate">{endpoint.label}</span>
            {height >= 40 && <span className="text-muted-foreground font-normal truncate">{STORE_SUBLABELS[status]}</span>}
          </span>
        </button>
      );
    })}
  </>
);
