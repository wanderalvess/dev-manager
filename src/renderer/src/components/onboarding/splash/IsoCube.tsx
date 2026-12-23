import React, { useId } from 'react';
import type { LucideIcon } from 'lucide-react';
import './iso.css';

// Geometria do cubo do logo (AppLogo): hexágono de raio 27, com 46,8 de largura e 54 de altura.
export const ISO_W = 46.8;
export const ISO_H = 54;
/** Folga entre os cubos da colmeia, em proporção da largura (1 = encostados). */
export const ISO_GAP = 1.18;
/** Unidades do desenho por `em`: um cubo mede 4em de largura. */
const UNITS_PER_EM = ISO_W / 4;

/** Distância entre os centros de dois cubos vizinhos e entre duas fileiras, em `em`. */
export const ISO_PITCH_EM = 4 * ISO_GAP;
export const ISO_ROW_EM = (ISO_PITCH_EM * Math.sqrt(3)) / 2;

const FACE_TOP = 'M23.4 0L46.8 13.5L23.4 27L0 13.5Z';
const FACE_LEFT = 'M0 13.5L23.4 27V54L0 40.5Z';
const FACE_RIGHT = 'M46.8 13.5V40.5L23.4 54V27Z';
const OUTLINE = 'M23.4 0L46.8 13.5V40.5L23.4 54L0 40.5V13.5ZM0 13.5L23.4 27L46.8 13.5M23.4 27V54';

export type IsoTone = 'ghost' | 'primary' | 'core';

/**
 * Um cubo isométrico: `ghost` é a vaga vazia, `primary` a área pronta e `core` o Hub. As cores estão em iso.css. Com
 * `glyph`, o ícone vai deitado na face de cima, na perspectiva do cubo.
 */
export const IsoCube: React.FC<{ tone: IsoTone; glyph?: LucideIcon; className?: string }> = ({ tone, glyph: Glyph, className = '' }) => (
  <svg viewBox="-1 -1 48.8 56" className={`iso-cube iso-${tone} ${className}`} aria-hidden="true" focusable="false">
    <path d={FACE_TOP} className="iso-top" />
    <path d={FACE_LEFT} className="iso-left" />
    <path d={FACE_RIGHT} className="iso-right" />
    {Glyph && (
      <g transform="translate(23.4 13.5) scale(0.74 0.427) translate(-12 -12)">
        <Glyph width={24} height={24} strokeWidth={2.4} className="iso-glyph" />
      </g>
    )}
  </svg>
);

interface IsoLatticeProps {
  /** Quantas colunas e fileiras duplas de cubos desenhar. Use números pares com `centered`. */
  cols: number;
  rows: number;
  /** Centraliza a malha no ponto de origem do pai, com um cubo exatamente em cima dele. */
  centered?: boolean;
  className?: string;
}

/**
 * Malha de cubos em contorno, no mesmo passo da colmeia da abertura. É um desenho parado (um `pattern` de SVG): o tamanho
 * segue o `font-size` de quem a contém, para casar com os cubos de verdade desenhados por cima.
 */
export const IsoLattice: React.FC<IsoLatticeProps> = ({ cols, rows, centered = false, className = '' }) => {
  // O useId devolve ":r1:"; sem os dois-pontos o id serve em url(#...)
  const id = `iso-lattice-${useId().replace(/:/g, '')}`;
  const tileW = ISO_W * ISO_GAP;
  const rowH = (tileW * Math.sqrt(3)) / 2;
  const tileH = rowH * 2;
  const widthEm = (cols * tileW) / UNITS_PER_EM;
  const heightEm = (rows * tileH) / UNITS_PER_EM;
  // Um cubo em cada canto do ladrilho e um no meio: os dos cantos se completam com os dos ladrilhos vizinhos
  const centers: Array<[number, number]> = [
    [0, 0],
    [tileW, 0],
    [0, tileH],
    [tileW, tileH],
    [tileW / 2, rowH]
  ];
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox={`0 0 ${cols * tileW} ${rows * tileH}`}
      className={`iso-lattice pointer-events-none ${centered ? 'absolute' : ''} ${className}`}
      style={{
        width: `${widthEm}em`,
        height: `${heightEm}em`,
        ...(centered ? { left: `${-widthEm / 2}em`, top: `${-heightEm / 2}em` } : null)
      }}
    >
      <defs>
        <pattern id={id} width={tileW} height={tileH} patternUnits="userSpaceOnUse">
          {centers.map(([cx, cy]) => (
            <path
              key={`${cx}-${cy}`}
              d={OUTLINE}
              transform={`translate(${cx - ISO_W / 2} ${cy - ISO_H / 2})`}
              fill="none"
              stroke="currentColor"
              strokeWidth={1}
              strokeLinejoin="round"
            />
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
};
