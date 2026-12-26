import React, { useCallback, useRef, useState } from 'react';
import { boundsOf, extendRange, isMultiple, type CellPos, type GridRange } from '../../utils/gridSelection';
import { RESULTS_GRID_ROW_HEIGHT } from '../../utils/resultsGridUtils';

interface UseGridSelectionParams {
  /** Linhas na ordem da tela. Outra lista (filtro, ordenação, consulta nova) desfaz a seleção, que é por posição. */
  rows: unknown[];
  columns: string[];
  containerRef: React.RefObject<HTMLElement | null>;
  onCopy: () => void;
}

const NO_COLUMNS: string[] = [];

/** A célula sob o ponteiro, pelos atributos que a linha desenha; -1 na coluna é o número da linha. */
function cellAt(target: EventTarget): CellPos | null {
  const el = (target as Element).closest?.<HTMLElement>('td[data-col]');
  const row = el?.closest<HTMLElement>('tr[data-row]');
  return el && row ? { row: Number(row.dataset.row), col: Number(el.dataset.col) } : null;
}

const isField = (target: EventTarget) => !!(target as Element).closest?.('input, textarea, button');

/** Seleção de várias células como no Excel: arrastar, Shift+clique, Shift+setas, número da linha, coluna inteira e Ctrl+A. */
export function useGridSelection({ rows, columns = NO_COLUMNS, containerRef, onCopy }: UseGridSelectionParams) {
  const [state, setState] = useState<{ rows: unknown[]; columns: string[]; range: GridRange } | null>(null);
  const [isSelecting, setIsSelecting] = useState(false);
  const isPressed = useRef(false);

  const range = state && state.rows === rows && state.columns === columns ? state.range : null;
  const bounds = range && rows.length > 0 && columns.length > 0 ? boundsOf(range, rows.length, columns.length) : null;
  const hasMultiple = !!bounds && isMultiple(bounds);

  const setRange = (next: GridRange) => setState({ rows, columns, range: next });
  const clear = useCallback(() => setState(null), []);

  const selectColumn = (column: string) => {
    const col = columns.indexOf(column);
    if (col < 0 || rows.length === 0) return;
    setRange({ anchor: { row: 0, col }, focus: { row: 0, col }, mode: 'columns' });
    containerRef.current?.focus({ preventScroll: true });
  };

  const onMouseDown = (e: React.MouseEvent) => {
    // Só o botão esquerdo: o direito abre o menu e precisa da seleção como está
    if (e.button !== 0 || isField(e.target)) return;
    const pos = cellAt(e.target);
    if (!pos) return;
    const mode = pos.col < 0 ? 'rows' : 'cells';
    if (e.shiftKey && range) {
      // Sem isto o navegador marcaria o texto entre os dois cliques
      e.preventDefault();
      containerRef.current?.focus({ preventScroll: true });
      setRange({ ...range, focus: pos, mode });
      return;
    }
    setRange({ anchor: pos, focus: pos, mode });
    isPressed.current = true;
    const release = () => {
      isPressed.current = false;
      setIsSelecting(false);
    };
    window.addEventListener('mouseup', release, { once: true });
  };

  const onMouseOver = (e: React.MouseEvent) => {
    if (!isPressed.current || !range) return;
    const pos = cellAt(e.target);
    if (!pos || (pos.row === range.focus.row && pos.col === range.focus.col)) return;
    // Dentro de uma célula o arraste marca o texto dela; ao sair, passa a marcar células
    window.getSelection()?.removeAllRanges();
    setIsSelecting(true);
    setRange({ ...range, focus: pos });
  };

  const showFocus = ({ row, col }: CellPos) => {
    requestAnimationFrame(() => {
      const container = containerRef.current;
      if (!container) return;
      const cell = container.querySelector(`tr[data-row="${row}"] > td[data-col="${Math.max(col, 0)}"]`);
      if (cell) cell.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      else container.scrollTop = row * RESULTS_GRID_ROW_HEIGHT;
    });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (isField(e.target) || rows.length === 0 || columns.length === 0) return;
    const isCommand = (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey;
    if (isCommand && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      setRange({ anchor: { row: 0, col: 0 }, focus: { row: rows.length - 1, col: columns.length - 1 }, mode: 'cells' });
      return;
    }
    if (!range) return;
    if (isCommand && e.key.toLowerCase() === 'c') {
      // Texto marcado dentro de uma célula: a cópia é a do navegador
      if (window.getSelection()?.toString()) return;
      e.preventDefault();
      onCopy();
    } else if (e.key === 'Escape' && hasMultiple) {
      e.stopPropagation();
      clear();
    } else if (e.shiftKey) {
      const next = extendRange(range, e.key, rows.length, columns.length);
      if (!next) return;
      e.preventDefault();
      setRange(next);
      showFocus(next.focus);
    }
  };

  return { bounds, hasMultiple, isSelecting, clear, selectColumn, handlers: { onMouseDown, onMouseOver, onKeyDown } };
}

export type GridSelection = ReturnType<typeof useGridSelection>;
