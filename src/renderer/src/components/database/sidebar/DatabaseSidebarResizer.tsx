import React from 'react';
import { SIDEBAR_WIDTH } from '../../../hooks/database/useDatabaseLayout';

interface DatabaseSidebarResizerProps {
  width: number;
  onResize: (width: number) => void;
}

const KEY_STEP = 24;

/** Borda arrastável da lateral: nomes de tabela longos deixam de ficar cortados. Duplo clique volta ao padrão. */
export const DatabaseSidebarResizer: React.FC<DatabaseSidebarResizerProps> = ({ width, onResize }) => {
  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const handle = e.currentTarget;
    const startX = e.clientX;
    handle.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => onResize(width + ev.clientX - startX);
    const stop = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', stop);
      handle.removeEventListener('pointercancel', stop);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', stop);
    handle.addEventListener('pointercancel', stop);
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Largura da lateral"
      aria-valuenow={width}
      aria-valuemin={SIDEBAR_WIDTH.min}
      aria-valuemax={SIDEBAR_WIDTH.max}
      tabIndex={0}
      title="Arraste para mudar a largura | Duplo clique para voltar ao padrão"
      onPointerDown={startDrag}
      onDoubleClick={() => onResize(SIDEBAR_WIDTH.initial)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') onResize(width - KEY_STEP);
        if (e.key === 'ArrowRight') onResize(width + KEY_STEP);
      }}
      className="absolute inset-y-0 -right-1 w-2 z-10 cursor-col-resize touch-none hover:bg-primary/30 focus-visible:bg-primary/40 focus:outline-hidden transition-colors"
    />
  );
};
