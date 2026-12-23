// Geometria da colmeia do Hub (o cubo do centro e seis em volta), comum à abertura e à tela de início. Tudo em `em`:
// quem desenha escolhe a escala pelo `font-size` e as duas telas saem com o mesmo desenho.
import type React from 'react';
import { ISO_PITCH_EM, ISO_ROW_EM } from './IsoCube';

/** Largura e altura de um cubo (a altura segue a proporção 54 / 46,8 do desenho) */
export const CUBE_W = 4;
export const CUBE_H = (4 * 54) / 46.8;
/** Quanto o rótulo fica afastado da borda do cubo */
const LABEL_GAP = 0.35;

export interface HiveSlot {
  x: number;
  y: number;
  side: 'left' | 'right';
}

/** As seis vagas em volta do Hub, no sentido horário a partir de cima à esquerda */
export const HIVE_SLOTS: readonly HiveSlot[] = [
  { x: -ISO_PITCH_EM / 2, y: -ISO_ROW_EM, side: 'left' },
  { x: ISO_PITCH_EM / 2, y: -ISO_ROW_EM, side: 'right' },
  { x: ISO_PITCH_EM, y: 0, side: 'right' },
  { x: ISO_PITCH_EM / 2, y: ISO_ROW_EM, side: 'right' },
  { x: -ISO_PITCH_EM / 2, y: ISO_ROW_EM, side: 'left' },
  { x: -ISO_PITCH_EM, y: 0, side: 'left' }
];

/** Caixa de um cubo cujo centro está em (x, y) a partir do centro da colmeia */
export const cubeBox = (x: number, y: number): React.CSSProperties => ({
  left: `${x - CUBE_W / 2}em`,
  top: `${y - CUBE_H / 2}em`,
  width: `${CUBE_W}em`,
  height: `${CUBE_H}em`
});

/** Conector do centro até a vaga: sai do centro e gira para o lado dela */
export const wireStyle = (slot: HiveSlot): React.CSSProperties => ({
  width: `${ISO_PITCH_EM}em`,
  transform: `rotate(${(Math.atan2(slot.y, slot.x) * 180) / Math.PI}deg)`
});

/** Onde o rótulo encosta: do lado de fora do cubo, na altura do meio dele */
export const labelPosition = (slot: HiveSlot): React.CSSProperties => {
  const edge = CUBE_W / 2 + LABEL_GAP;
  return {
    top: `${slot.y}em`,
    ...(slot.side === 'left' ? { right: `${edge - slot.x}em` } : { left: `${slot.x + edge}em` })
  };
};
