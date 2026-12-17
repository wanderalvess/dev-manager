import React from 'react';
import {
  branchControls,
  cubicPoint,
  easeInOut,
  endpointHeight,
  SCENE,
  sceneStatus,
  STEP_POSITIONS,
  trackPoint,
  type SceneStatus,
  type TimelineFrame,
  type TraceAnimationModel,
  worstStatus
} from '../../utils/traceAnimationModel';
import { TraceSceneNodes, TraceSceneStores } from './TraceSceneNodes';

// Literais completos para o scanner do Tailwind
const STROKE: Record<SceneStatus, string> = {
  ok: 'stroke-success',
  failed: 'stroke-danger',
  pending: 'stroke-warning',
  unknown: 'stroke-muted-foreground',
  skipped: 'stroke-muted-foreground',
  unreached: 'stroke-border'
};
const FILL: Record<SceneStatus, string> = {
  ok: 'fill-success',
  failed: 'fill-danger',
  pending: 'fill-warning',
  unknown: 'fill-muted-foreground',
  skipped: 'fill-muted-foreground',
  unreached: 'fill-border'
};
/** Sem evidência e pulado ficam tracejados: o trecho existe, mas ninguém provou que o lote passou por ali. */
const dashFor = (status: SceneStatus) => (status === 'unknown' || status === 'skipped' ? '6 6' : undefined);

/** Trecho provado ok ganha pontinhos correndo por cima: os dados fluindo por ali. */
const flows = (status: SceneStatus, reducedMotion: boolean) => status === 'ok' && !reducedMotion;
const FLOW = 'stroke-card trace-flow';

// Bordas dos cartões dos sistemas, onde os trilhos encostam (as "portas")
const HALF = SCENE.nodeWidth / 2;
const PORTS: { x: number; link: number[] }[] = [
  { x: STEP_POSITIONS[0].x + HALF, link: [1, 2] },
  { x: STEP_POSITIONS[2].x - HALF, link: [1, 2] },
  { x: STEP_POSITIONS[2].x + HALF, link: [3, 4] },
  { x: STEP_POSITIONS[4].x - HALF, link: [3, 4] }
];

const CARD_XS = [0, 2, 4].map((i) => STEP_POSITIONS[i].x);
const underCard = (x: number) => CARD_XS.some((cx) => Math.abs(x - cx) < HALF);
/** Rabo do lote: no máximo 40 px atrás dele e nunca por cima do cartão de onde saiu. */
const tailX = (fromX: number, headX: number) => {
  const x = Math.max(fromX, headX - 40);
  const card = CARD_XS.find((cx) => Math.abs(x - cx) < HALF);
  return card === undefined ? x : card + HALF;
};

const branchPath = (y: number) => {
  const [from, c1, c2, to] = branchControls(y);
  return `M${from.x},${from.y} C${c1.x},${c1.y} ${c2.x},${c2.y} ${to.x},${to.y}`;
};

/** O lote: um núcleo com halo, para destacar do trilho colorido por baixo. */
const Packet: React.FC<{ x: number; y: number; small?: boolean }> = ({ x, y, small = false }) => (
  <g>
    <circle cx={x} cy={y} r={small ? 10 : 13} className="fill-primary" opacity={0.18} />
    <circle cx={x} cy={y} r={small ? 5.5 : 7} className="fill-primary stroke-card" strokeWidth={2} />
  </g>
);

interface TraceAnimationSceneProps {
  model: TraceAnimationModel;
  frame: TimelineFrame;
  reducedMotion: boolean;
  selectedKey: string | null;
  onSelect: (key: string) => void;
}

/**
 * O desenho do percurso em pixels fixos: trilhos e ramos num SVG por baixo, sistemas e lojas em HTML por cima
 * (texto em tamanho real, botões de verdade) e o lote num SVG no topo.
 */
export const TraceAnimationScene: React.FC<TraceAnimationSceneProps> = ({ model, frame, reducedMotion, selectedKey, onSelect }) => {
  const arrivalIndex = model.steps.findIndex((step) => step.id === 'pdv-arrival');
  const arrivalShown = arrivalIndex >= 0 && sceneStatus(model, frame, arrivalIndex) !== 'unreached';
  const current = model.steps[frame.index];
  const stopStep = model.steps[model.stopIndex];
  const eased = easeInOut(frame.t);
  const size = { width: SCENE.width, height: SCENE.height };
  // Passo que acontece dentro de um sistema (o lote não anda): o cartão já mostra o passo, e o lote por cima taparia o chip
  // Uma ligação entre sistemas assume o pior status já revelado dos seus dois trechos
  const linkStatus = (indexes: number[]): SceneStatus => {
    const shown = indexes.map((index) => sceneStatus(model, frame, index)).filter((status) => status !== 'unreached');
    return shown.length === 0 ? 'unreached' : worstStatus(shown as Exclude<SceneStatus, 'unreached'>[]);
  };
  const insideNode = (index: number) => index <= 0 || STEP_POSITIONS[Math.min(index, STEP_POSITIONS.length - 1)].x === STEP_POSITIONS[index - 1]?.x;

  return (
    <div className="relative mx-auto" style={size}>
      <svg {...size} className="absolute inset-0" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => {
          const step = model.steps[i];
          if (!step) return null;
          const from = STEP_POSITIONS[i - 1];
          const status = sceneStatus(model, frame, i);
          const to = STEP_POSITIONS[i];
          return (
            <g key={step.id} strokeLinecap="round">
              <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} className="stroke-border" strokeWidth={8} opacity={0.45} />
              {status !== 'unreached' && (
                <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} className={STROKE[status]} strokeWidth={4} strokeDasharray={dashFor(status)} />
              )}
              {flows(status, reducedMotion) && <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} className={FLOW} strokeWidth={2} strokeDasharray="1 11" opacity={0.85} />}
              {frame.index === i && !frame.done && (
                <line x1={from.x} y1={from.y} x2={trackPoint(i, eased).x} y2={from.y} className="stroke-primary" strokeWidth={4} />
              )}
            </g>
          );
        })}
        {model.endpoints.map((endpoint) => {
          const status: SceneStatus = arrivalShown ? endpoint.status : 'unreached';
          return (
            <g key={endpoint.key} fill="none" strokeLinecap="round">
              <path d={branchPath(endpoint.y)} className="stroke-border" strokeWidth={8} opacity={0.45} />
              {status !== 'unreached' && <path d={branchPath(endpoint.y)} className={STROKE[status]} strokeWidth={4} strokeDasharray={dashFor(status)} />}
              {flows(status, reducedMotion) && <path d={branchPath(endpoint.y)} className={FLOW} strokeWidth={2} strokeDasharray="1 11" opacity={0.85} />}
              <circle cx={SCENE.endpointX} cy={endpoint.y} r={4.5} className={`fill-card ${status === 'unreached' ? 'stroke-border' : STROKE[status]}`} strokeWidth={2} />
              {status === 'pending' && !reducedMotion && (
                <circle r={5} className="fill-warning">
                  <animateMotion dur="1.8s" repeatCount="indefinite" path={branchPath(endpoint.y)} />
                </circle>
              )}
            </g>
          );
        })}
      </svg>

      <TraceSceneNodes model={model} frame={frame} />
      <TraceSceneStores
        endpoints={model.endpoints}
        arrivalShown={arrivalShown}
        height={endpointHeight(model.endpoints.length)}
        selectedKey={selectedKey}
        onSelect={onSelect}
      />

      <svg {...size} className="absolute inset-0 pointer-events-none" aria-hidden="true">
        {PORTS.map((port) => {
          const status = linkStatus(port.link);
          return <circle key={port.x} cx={port.x} cy={SCENE.nodeY} r={4.5} className={`fill-card ${status === 'unreached' ? 'stroke-border' : STROKE[status]}`} strokeWidth={2} />;
        })}
        <circle cx={SCENE.branchFromX} cy={SCENE.nodeY} r={4.5} className={`fill-card ${arrivalShown ? 'stroke-primary' : 'stroke-border'}`} strokeWidth={2} />
        {!frame.done && current?.id === 'pdv-arrival' &&
          model.endpoints.map((endpoint) => {
            const point = cubicPoint(...branchControls(endpoint.y), eased);
            return <Packet key={endpoint.key} x={point.x} y={point.y} small />;
          })}
        {!frame.done && current && current.id !== 'pdv-arrival' && !insideNode(frame.index) && (() => {
          const point = trackPoint(frame.index, eased);
          // Saindo ou entrando num sistema, o lote passa por baixo do cartão em vez de tapar os passos
          if (underCard(point.x)) return null;
          const tail = trackPoint(frame.index, Math.max(0, eased - 0.35));
          return (
            <g>
              <line x1={tailX(tail.x, point.x)} y1={tail.y} x2={point.x} y2={point.y} className="stroke-primary" strokeWidth={6} strokeLinecap="round" opacity={0.3} />
              <Packet x={point.x} y={point.y} />
            </g>
          );
        })()}
        {frame.done && stopStep && stopStep.id !== 'pdv-arrival' && !insideNode(model.stopIndex) && (() => {
          const point = trackPoint(model.stopIndex, 1);
          return (
            <g>
              <circle cx={point.x} cy={point.y} r={15} fill="none" className={`${STROKE[stopStep.status]} ${reducedMotion ? '' : 'animate-pulse'}`} strokeWidth={2.5} opacity={0.6} />
              <circle cx={point.x} cy={point.y} r={7} className={`${FILL[stopStep.status]} stroke-card`} strokeWidth={2} />
            </g>
          );
        })()}
      </svg>
    </div>
  );
};
