import React, { useRef, useEffect, useMemo, useState } from 'react';
import { DatabaseConnectionConfig, QueryResult, TableColumnInfo } from '../../../../shared/types';
import { useVirtualScroll } from '../../hooks/useVirtualScroll';
import { useResultsGridEditing } from '../../hooks/database/useResultsGridEditing';
import { useResultsGridColumnResize } from '../../hooks/database/useResultsGridColumnResize';
import { useGridSelection } from '../../hooks/database/useGridSelection';
import { useGridCopy } from '../../hooks/database/useGridCopy';
import type { GridFormat } from '../../utils/gridCellText';
import { containsCell, summarizeSelection } from '../../utils/gridSelection';
import { RESULTS_GRID_ROW_HEIGHT } from '../../utils/resultsGridUtils';
import { ResultsGridStates } from './grid/ResultsGridStates';
import { ResultsGridToolbar } from './grid/ResultsGridToolbar';
import { ResultsGridHeader } from './grid/ResultsGridHeader';
import { ResultsGridBody } from './grid/ResultsGridBody';
import { GridSelectionBar } from './grid/GridSelectionBar';
import { ResultsGridContextMenu, type ResultsGridContextMenuState } from './grid/ResultsGridContextMenu';
import { CellViewerModal } from './CellViewerModal';
import type { GridRowActions } from '../../hooks/database/useWorkspaceRecords';
import type { GridLinks } from '../../hooks/database/useRecordLinks';
import { EMPTY_PENDING, pendingCount as countPending, pendingValuesOf, type PendingChanges } from '../../utils/gridPendingChanges';

const NO_COLUMNS: string[] = [];

export interface ResultsDataGridProps {
  queryResult: QueryResult | null;
  isExecuting?: boolean;
  processedRows: any[];
  searchTerm: string;
  setSearchTerm: (s: string) => void;
  columnFilters: Record<string, string>;
  setColumnFilters: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  sortConfig: { column: string; direction: 'asc' | 'desc' } | null;
  onToggleSort: (column: string, direction?: 'asc' | 'desc') => void;
  hasActiveFilters: boolean;
  onClearAllFilters: () => void;
  columnDataTypes: Record<string, 'number' | 'date' | 'boolean' | 'object' | 'string'>;
  /** Como cada valor aparece e é copiado (data na hora local, em DD/MM/AAAA). */
  format: GridFormat;
  selectedRowIndex: number | null;
  setSelectedRowIndex: (idx: number | null) => void;
  activeColumnMenu: string | null;
  setActiveColumnMenu: (col: string | null) => void;
  cellContextMenu: ResultsGridContextMenuState | null;
  setCellContextMenu: React.Dispatch<React.SetStateAction<ResultsGridContextMenuState | null>>;
  onCopyCell: (text: any, cellKey?: string, columnName?: string) => void;
  onFilterByCellValue: (col: string, val: any) => void;
  /** Nome da tabela de origem quando o resultado atual é um `SELECT * FROM <tabela>` simples — habilita inserir/editar/excluir linhas. */
  editableTableName?: string | null;
  editableColumns?: TableColumnInfo[];
  isMutatingRow?: boolean;
  onInsertRow?: (values: Record<string, any>) => void;
  onUpdateCell?: (row: Record<string, any>, column: string, newValue: any) => void;
  onDeleteRow?: (row: Record<string, any>) => void;
  /** Alterações em lote ainda não gravadas (edições, exclusões e novas linhas). */
  pending?: PendingChanges;
  keyColumns?: string[];
  onApplyPending?: () => void;
  onDiscardPending?: () => void;
  onUnstageInsert?: (index: number) => void;
  /** Conexão da aba; usada para estimar as linhas da tabela quando o resultado vem vazio. */
  connection?: DatabaseConnectionConfig | null;
  /** Comando que gerou o resultado: a ajuda do erro usa os valores dele. */
  resultSql?: string;
  onRunSql?: (sql: string) => void;
  onInsertInto?: (table: string, values: Record<string, string>) => void;
  /** Formulário e cópia como SQL para a linha. */
  rowActions?: GridRowActions;
  /** Para onde as colunas apontam e quem usa o valor. */
  links?: GridLinks;
}

export const ResultsDataGrid: React.FC<ResultsDataGridProps> = ({
  queryResult,
  isExecuting = false,
  processedRows,
  searchTerm,
  setSearchTerm,
  columnFilters,
  setColumnFilters,
  sortConfig,
  onToggleSort,
  hasActiveFilters,
  onClearAllFilters,
  columnDataTypes,
  format,
  selectedRowIndex,
  setSelectedRowIndex,
  activeColumnMenu,
  setActiveColumnMenu,
  cellContextMenu,
  setCellContextMenu,
  onCopyCell,
  onFilterByCellValue,
  editableTableName = null,
  editableColumns = [],
  isMutatingRow = false,
  onInsertRow,
  onUpdateCell,
  onDeleteRow,
  pending = EMPTY_PENDING,
  keyColumns = [],
  onApplyPending,
  onDiscardPending,
  onUnstageInsert,
  connection = null,
  resultSql,
  onRunSql,
  onInsertInto,
  rowActions,
  links
}) => {
  const tableContainerRef = useRef<HTMLDivElement | null>(null);
  const isEditable = Boolean(editableTableName && onUpdateCell && onInsertRow && onDeleteRow);
  const { columnWidths, startResize, expandColumn } = useResultsGridColumnResize();
  const [viewerCell, setViewerCell] = useState<{
    column: string;
    value: any;
    rowIndex: number;
    dataType: 'number' | 'date' | 'boolean' | 'object' | 'string';
  } | null>(null);

  const handleOpenViewer = (column: string, value: any, rowIndex: number) => {
    setViewerCell({ column, value, rowIndex, dataType: columnDataTypes[column] || 'string' });
  };

  const editing = useResultsGridEditing({
    isEditable,
    isMutatingRow,
    editableColumns,
    format,
    onInsertRow,
    onUpdateCell
  });

  // Hook de Virtualização de Alta Performance (Windowing a 60 FPS)
  const virtual = useVirtualScroll(tableContainerRef, { itemCount: processedRows.length, itemHeight: RESULTS_GRID_ROW_HEIGHT, overscan: 10 });
  const { isVirtual, onScroll, setContainerRef, scrollToTop } = virtual;

  const columns = queryResult?.columns ?? NO_COLUMNS;
  const selection = useGridSelection({ rows: processedRows, columns, containerRef: tableContainerRef, onCopy: () => copy.cells() });
  const { bounds, hasMultiple, isSelecting } = selection;
  const isNumeric = (column: string) => columnDataTypes[column] === 'number';
  /** Linhas e colunas selecionadas, com as alterações ainda não gravadas: é o que está à vista. */
  const block = useMemo(() => {
    if (!bounds) return null;
    const rows = processedRows.slice(bounds.top, bounds.bottom + 1).map((row) => {
      const changes = pendingValuesOf(pending, row, keyColumns);
      return changes ? { ...row, ...changes } : row;
    });
    return { rows, columns: columns.slice(bounds.left, bounds.right + 1) };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `bounds` é um objeto novo a cada render; o que conta são os limites
  }, [bounds?.top, bounds?.bottom, bounds?.left, bounds?.right, processedRows, columns, pending, keyColumns]);
  const copy = useGridCopy({
    getBlock: () => block,
    selectedColumns: block?.columns.length ?? 0,
    format,
    isNumeric,
    tableName: editableTableName,
    tableColumns: editableColumns,
    dialect: connection?.type
  });
  const summary = useMemo(
    () => (hasMultiple && !isSelecting && block ? summarizeSelection(block.rows, block.columns, (c) => columnDataTypes[c] === 'number') : null),
    [hasMultiple, isSelecting, block, columnDataTypes]
  );

  // Reseta a rolagem para o topo quando uma nova consulta for carregada
  useEffect(() => {
    scrollToTop();
  }, [queryResult, scrollToTop]);

  const stateView = ResultsGridStates({
    queryResult, isExecuting, tableName: editableTableName, connection, sql: resultSql, onRunSql, onInsertInto, onInsertRecord: rowActions?.insert
  });
  if (stateView || !queryResult) return stateView;

  const selectedRow = selectedRowIndex !== null ? processedRows[selectedRowIndex] : undefined;
  const { edit, duplicate } = rowActions ?? {};

  return (
    <div className="flex flex-col h-full">
      <ResultsGridToolbar
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        isEditable={isEditable}
        editableTableName={editableTableName}
        isAddingRow={editing.isAddingRow}
        isMutatingRow={isMutatingRow}
        onStartAddingRow={editing.startAddingRow}
        isVirtual={isVirtual}
        hasActiveFilters={hasActiveFilters}
        onClearAllFilters={onClearAllFilters}
        visibleRowCount={processedRows.length}
        totalRowCount={queryResult.rowCount}
        pendingCount={countPending(pending)}
        onApplyPending={onApplyPending}
        onDiscardPending={onDiscardPending}
        onInsertRecord={rowActions?.insert}
        onEditRecord={selectedRow && edit ? () => edit(selectedRow) : undefined}
        onDuplicateRecord={selectedRow && duplicate ? () => duplicate(selectedRow) : undefined}
      />

      {/* Tabela de Resultados Virtualizada */}
      <div
        ref={setContainerRef}
        onScroll={onScroll}
        {...selection.handlers}
        tabIndex={0}
        role="region"
        aria-label="Resultado da consulta"
        className="flex-1 overflow-auto min-w-full relative outline-hidden focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-primary"
      >
        <table className="min-w-full divide-y divide-border/60 text-xs font-mono border-separate border-spacing-0">
          <ResultsGridHeader
            columns={columns}
            columnDataTypes={columnDataTypes}
            columnFilters={columnFilters}
            setColumnFilters={setColumnFilters}
            sortConfig={sortConfig}
            onToggleSort={onToggleSort}
            activeColumnMenu={activeColumnMenu}
            setActiveColumnMenu={setActiveColumnMenu}
            columnWidths={columnWidths}
            onStartResize={startResize}
            onExpandColumn={expandColumn}
            onSelectColumn={selection.selectColumn}
          />

          <ResultsGridBody
            rows={processedRows}
            totalRows={queryResult.rows.length}
            columns={columns}
            columnDataTypes={columnDataTypes}
            format={format}
            virtual={virtual}
            editing={editing}
            selection={hasMultiple ? selection.bounds : null}
            selectedRowIndex={selectedRowIndex}
            isEditable={isEditable}
            isMutatingRow={isMutatingRow}
            pending={pending}
            keyColumns={keyColumns}
            onUnstageInsert={onUnstageInsert}
            tableName={editableTableName}
            connection={connection}
            onClearAllFilters={onClearAllFilters}
            onSelectRow={setSelectedRowIndex}
            onCopyCell={onCopyCell}
            onOpenContextMenu={setCellContextMenu}
            onOpenViewer={handleOpenViewer}
            columnWidths={columnWidths}
            links={links}
          />
        </table>
      </div>

      {summary && <GridSelectionBar summary={summary} copy={copy} isPartial={!!queryResult.truncated} onClear={selection.clear} />}

      {cellContextMenu && (
        <ResultsGridContextMenu
          menu={cellContextMenu}
          isEditable={isEditable}
          isMutatingRow={isMutatingRow}
          processedRows={processedRows}
          format={format}
          selectionCopy={hasMultiple && containsCell(bounds, cellContextMenu.rowIndex, columns.indexOf(cellContextMenu.column)) ? copy : undefined}
          onClose={() => setCellContextMenu(null)}
          onCopyCell={onCopyCell}
          onFilterByCellValue={onFilterByCellValue}
          onStartEditing={editing.startEditingCell}
          onOpenViewer={handleOpenViewer}
          onDeleteRow={onDeleteRow}
          rowActions={rowActions}
          links={links}
        />
      )}

      {viewerCell && (
        <CellViewerModal
          isOpen={Boolean(viewerCell)}
          onClose={() => setViewerCell(null)}
          columnName={viewerCell.column}
          value={viewerCell.value}
          text={format.text(viewerCell.column, viewerCell.value)}
          rowIndex={viewerCell.rowIndex}
          dataType={viewerCell.dataType}
          onCopyCell={onCopyCell}
        />
      )}
    </div>
  );
};
