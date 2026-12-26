import React from 'react';
import { Copy, CopyPlus, FileCode2, FileSpreadsheet, Filter, GitCompareArrows, ListFilter, Maximize2, Pencil, SquarePen, Trash2 } from 'lucide-react';
import type { GridFormat } from '../../../utils/gridCellText';
import type { GridCopyActions } from '../../../hooks/database/useGridCopy';
import type { GridRowActions } from '../../../hooks/database/useWorkspaceRecords';
import type { GridLinks } from '../../../hooks/database/useRecordLinks';
import { DbContextMenu, type DbMenuEntry } from '../DbContextMenu';
import { linkMenuEntries } from './linkMenuEntries';

export interface ResultsGridContextMenuState {
  x: number;
  y: number;
  column: string;
  value: any;
  rowIndex: number;
}

interface ResultsGridContextMenuProps {
  menu: ResultsGridContextMenuState;
  isEditable: boolean;
  isMutatingRow: boolean;
  processedRows: any[];
  format: GridFormat;
  /** Presente quando o clique foi dentro de uma seleção de várias células. */
  selectionCopy?: GridCopyActions;
  onClose: () => void;
  onCopyCell: (text: any, cellKey?: string, columnName?: string) => void;
  onFilterByCellValue: (col: string, val: any) => void;
  onStartEditing: (rowIndex: number, column: string, value: any) => void;
  onOpenViewer?: (column: string, value: any, rowIndex: number) => void;
  onDeleteRow?: (row: Record<string, any>) => void;
  rowActions?: GridRowActions;
  links?: GridLinks;
}

/** Menu do botão direito numa célula: o que fazer com o valor e com a linha inteira. */
export const ResultsGridContextMenu: React.FC<ResultsGridContextMenuProps> = ({
  menu,
  isEditable,
  isMutatingRow,
  processedRows,
  format,
  selectionCopy,
  onClose,
  onCopyCell,
  onFilterByCellValue,
  onStartEditing,
  onOpenViewer,
  onDeleteRow,
  rowActions,
  links
}) => {
  const row = processedRows[menu.rowIndex];
  const entries: DbMenuEntry[] = [];
  if (selectionCopy) {
    const { cells, excel, inCondition, inserts } = selectionCopy;
    entries.push({ section: 'Células selecionadas' }, { label: 'Copiar seleção', icon: Copy, hint: 'Ctrl+C', onSelect: cells });
    entries.push({ label: 'Copiar para o Excel', icon: FileSpreadsheet, hint: 'Com os nomes das colunas e vírgula decimal', onSelect: excel });
    if (inCondition) entries.push({ label: 'Copiar como condição IN', icon: ListFilter, hint: 'COLUNA IN (...) com os valores diferentes', onSelect: inCondition });
    entries.push({ label: 'Copiar como INSERTs', icon: FileCode2, onSelect: inserts }, { section: 'Esta célula' });
  }
  const label = menu.value === null || menu.value === undefined ? '[NULL]' : format.text(menu.column, menu.value);
  entries.push(
    { label: `Filtrar por "${label}"`, icon: Filter, onSelect: () => onFilterByCellValue(menu.column, menu.value) },
    { label: 'Copiar valor', icon: Copy, onSelect: () => onCopyCell(menu.value, undefined, menu.column) }
  );
  if (onOpenViewer) {
    entries.push({ label: 'Ver valor completo...', icon: Maximize2, onSelect: () => onOpenViewer(menu.column, menu.value, menu.rowIndex) });
  }
  if (isEditable) {
    entries.push({ label: 'Editar valor', icon: Pencil, onSelect: () => onStartEditing(menu.rowIndex, menu.column, menu.value) });
  }

  if (row && links) entries.push(...linkMenuEntries(links, menu.column, row));

  if (row && rowActions) {
    const { edit, duplicate, compare, copyInsert, copyUpdate } = rowActions;
    entries.push({ section: 'Linha inteira' });
    if (edit) entries.push({ label: 'Editar em formulário...', icon: SquarePen, onSelect: () => edit(row) });
    if (duplicate) entries.push({ label: 'Duplicar registro...', icon: CopyPlus, onSelect: () => duplicate(row) });
    if (compare) entries.push({ label: 'Comparar com outra base ou filial...', icon: GitCompareArrows, onSelect: () => compare(row) });
    entries.push({ label: 'Copiar como INSERT', icon: FileCode2, onSelect: () => copyInsert(row) });
    if (copyUpdate) entries.push({ label: 'Copiar como UPDATE', icon: FileCode2, onSelect: () => copyUpdate(row) });
  }
  if (isEditable && row && onDeleteRow) {
    entries.push({ label: 'Marcar linha para exclusão', icon: Trash2, tone: 'danger', disabled: isMutatingRow, onSelect: () => onDeleteRow(row) });
  }

  return <DbContextMenu x={menu.x} y={menu.y} title={menu.column} entries={entries} onClose={onClose} />;
};
