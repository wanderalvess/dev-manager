import React from 'react';
import { bootItemState, type BootItemState } from '../onboardingContent';
import { IsoCube, IsoLattice } from './IsoCube';
import { HIVE_SLOTS, cubeBox, labelPosition, wireStyle } from './hiveGeometry';

const STATE_TEXT: Record<BootItemState, string> = { done: 'pronto', loading: 'carregando', queued: 'na fila' };
const STATE_CLASS: Record<BootItemState, string> = {
  done: 'text-success',
  loading: 'text-foreground',
  queued: 'text-muted-foreground/70'
};

interface HubAssemblyProps {
  /** Nome de cada área, na ordem em que ficam prontas (no máximo seis: uma por vaga) */
  items: readonly string[];
  /** Quantas áreas já estão prontas */
  completed: number;
}

/**
 * O Hub se montando: o cubo do logo no centro e, em volta, um cubo para cada área do app. Cada um chega como uma vaga
 * vazia, ganha a cor do tema quando a área fica pronta e se liga ao centro por um conector; o nome vai ao lado, como num
 * desenho de montagem. Atrás, a malha de cubos continua no mesmo passo até sumir.
 *
 * O ponto de origem (tamanho zero) é o centro do Hub: tudo é posicionado em `em` a partir dele, e o `font-size` do
 * `.hub-anchor` (splashIntro.css) dá a escala. Só transform e opacity são animados.
 */
export const HubAssembly: React.FC<HubAssemblyProps> = ({ items, completed }) => {
  // As vagas estão no sentido horário: é a ordem em que as áreas ficam prontas
  const slots = HIVE_SLOTS.slice(0, items.length);
  const ready = completed >= items.length;
  return (
    <div aria-hidden="true" className="hub-anchor absolute w-0 h-0">
      <IsoLattice cols={40} rows={22} centered className="hub-lattice" />
      <div className="hub-fly absolute left-0 top-0 w-0 h-0">
        {slots.map((slot, i) => (
          <span
            key={`wire-${items[i]}`}
            className={`hub-wire ${i < completed ? 'is-on' : ''}`}
            style={wireStyle(slot)}
          >
            <span className="hub-wire-fill" />
          </span>
        ))}
        {slots.map((slot, i) => (
          <div key={items[i]} className="hub-slot absolute" style={{ ...cubeBox(slot.x, slot.y), animationDelay: `${0.3 + i * 0.07}s` }}>
            <div className={`hub-cube relative w-full h-full ${i < completed ? 'is-on' : ''}`}>
              <IsoCube tone="ghost" className="absolute inset-0 w-full h-full" />
              <IsoCube tone="primary" className="hub-cube-fill absolute inset-0 w-full h-full" />
            </div>
          </div>
        ))}
        <div className="hub-core absolute" style={cubeBox(0, 0)}>
          {ready && <IsoCube tone="primary" className="hub-pulse absolute inset-0 w-full h-full" />}
          <IsoCube tone="core" className="relative w-full h-full" />
        </div>
      </div>
      {slots.map((slot, i) => {
        const state = bootItemState(i, completed);
        const left = slot.side === 'left';
        return (
          <div
            key={`label-${items[i]}`}
            className={`hub-label absolute hidden min-[60rem]:flex items-center ${left ? 'flex-row-reverse' : ''}`}
            // O atraso vai numa variável: escrito direto em animationDelay ele valeria também para a saída
            style={{ ...labelPosition(slot), '--enter-delay': `${0.55 + i * 0.07}s` } as React.CSSProperties}
          >
            <span className={`hub-leader ${state === 'done' ? 'is-on' : ''}`} />
            <span className={`flex flex-col gap-0.5 whitespace-nowrap ${left ? 'items-end pr-3' : 'items-start pl-3'}`}>
              <span className="text-sm 2xl:text-base font-semibold leading-tight text-foreground">{items[i]}</span>
              <span className={`text-xs 2xl:text-sm leading-tight transition-colors ${STATE_CLASS[state]}`}>{STATE_TEXT[state]}</span>
            </span>
          </div>
        );
      })}
    </div>
  );
};
