import React from 'react';
import './iso.css';

// Metade da largura e altura de um andar, nas unidades do desenho
const HALF = 8.66;
const STEP = 10;

export interface EnvTowerLevel {
  label: string;
  on: boolean;
}

/**
 * Um ambiente como torre de cubos isométricos: um andar por container, de cima para baixo, aceso quando está rodando.
 * É o mesmo cubo do logo e da abertura, empilhado. Decorativo: quem lê a tela ouve o estado pelas etiquetas ao lado.
 */
export const EnvTower: React.FC<{ levels: readonly EnvTowerLevel[]; className?: string }> = ({ levels, className = '' }) => {
  if (levels.length === 0) return null;
  const height = STEP + levels.length * STEP;
  return (
    <svg
      viewBox={`-0.5 -0.5 ${HALF * 2 + 1} ${height + 1}`}
      className={`iso-tower shrink-0 ${className}`}
      aria-hidden="true"
      focusable="false"
    >
      {levels.map((level, k) => {
        const y = k * STEP;
        return (
          <g key={level.label} className={level.on ? 'is-on' : ''}>
            <path className="iso-left" d={`M0 ${y + 5}L${HALF} ${y + 10}V${y + 20}L0 ${y + 15}Z`} />
            <path className="iso-right" d={`M${HALF * 2} ${y + 5}V${y + 15}L${HALF} ${y + 20}V${y + 10}Z`} />
            {k === 0 && <path className="iso-top" d={`M${HALF} 0L${HALF * 2} 5L${HALF} 10L0 5Z`} />}
          </g>
        );
      })}
    </svg>
  );
};
