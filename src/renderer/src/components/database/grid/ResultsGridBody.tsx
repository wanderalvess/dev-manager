import React from 'react';
import type { DatabaseConnectionConfig } from '../../../../../shared/types';
import type { useResultsGridEditing } from '../../../hooks/database/useResultsGridEditing';
import type { useVirtualScroll } from '../../../hooks/useVirtualScroll';
import type { GridBounds } from '../../../utils/gridSelection';
import { isRowDeleted, pendingValuesOf, type PendingChanges } from '../../../utils/gridPendingChanges';
import { computeBottomSpacerHeight } from '../../../utils/resultsGridUtils';
import { ResultsGridEmptyState } from './ResultsGridEmptyState';
import { ResultsGridNewRow } from './ResultsGridNewRow';
import { ResultsGridPendingInserts } from './ResultsGridPendingInserts';
import { ResultsGridRow } from './ResultsGridRow';

type RowProps = React.ComponentProps<typeof ResultsGridRow>;

interface ResultsGridBodyProps
  extends Pick<RowProps, 'columns' | 'columnDataTypes' | 'format' | 'isEditable' | 'onSelectRow' | 'onCopyCell' | 'onOpenContextMenu' | 'onOpenViewer' | 'columnWidths' | 'links'> {
  rows: Record<string, any>[];
  /** Linhas da consulta antes de busca e filtros. */
  totalRows: number;
  virtual: Pick<ReturnType<typeof useVirtualScroll>, 'virtualItems' | 'totalHeight' | 'offsetY' | 'isVirtual'>;
  editing: ReturnType<typeof useResultsGridEditing>;
  selection: GridBounds | null;
  selectedRowIndex: number | null;
  isMutatingRow: boolean;
  pending: PendingChanges;
  keyColumns: string[];
  onUnstageInsert?: (index: number) => void;
  tableName: string | null;
  connection: DatabaseConnectionConfig | null;
  onClearAllFilters: () => void;
}

const Spacer: React.FC<{ height: number; colSpan: number }> = ({ height, colSpan }) => (
  <tr style={{ height: `${height}px` }}>
    <td colSpan={colSpan} style={{ padding: 0, border: 'none' }}>
      <div style={{ height: `${height}px` }} />
    </td>
  </tr>
);

/** Corpo da tabela de resultados: linha nova, inserções pendentes e só as linhas visíveis, com espaço no lugar das outras. */
export const ResultsGridBody: React.FC<ResultsGridBodyProps> = ({
  rows, totalRows, columns, columnDataTypes, format, virtual, editing, selection, selectedRowIndex, isEditable, isMutatingRow,
  pending, keyColumns, onUnstageInsert, tableName, connection, onClearAllFilters, onSelectRow, onCopyCell, onOpenContextMenu,
  onOpenViewer, columnWidths, links
}) => {
  const { virtualItems, totalHeight, offsetY, isVirtual } = virtual;
  const colSpan = columns.length + 1;
  const bottomHeight = computeBottomSpacerHeight(totalHeight, offsetY, virtualItems.length);
  const visible = isVirtual ? virtualItems.map((v) => v.index) : rows.map((_, i) => i);

  return (
    <tbody className="divide-y divide-border/40">
      {editing.isAddingRow && (
        <ResultsGridNewRow
          columns={columns}
          draft={editing.newRowDraft}
          isMutatingRow={isMutatingRow}
          onChangeField={editing.updateDraftField}
          onConfirm={editing.confirmAddingRow}
          onCancel={editing.cancelAddingRow}
        />
      )}
      <ResultsGridPendingInserts inserts={pending.inserts} columns={columns} format={format} columnWidths={columnWidths} onUnstageInsert={onUnstageInsert} />
      {rows.length === 0 ? (
        <ResultsGridEmptyState columnCount={colSpan} totalRows={totalRows} tableName={tableName} connection={connection} onClearAllFilters={onClearAllFilters} />
      ) : (
        <>
          {isVirtual && offsetY > 0 && <Spacer height={offsetY} colSpan={colSpan} />}
          {visible.map((idx) => (
            <ResultsGridRow
              key={idx}
              row={rows[idx]}
              index={idx}
              columns={columns}
              columnDataTypes={columnDataTypes}
              format={format}
              selection={selection}
              isSelected={selectedRowIndex === idx}
              isEditable={isEditable}
              editingCell={editing.editingCell}
              onSelectRow={onSelectRow}
              onCopyCell={onCopyCell}
              onStartEditing={editing.startEditingCell}
              onChangeEditingValue={editing.changeEditingValue}
              onCommitEditing={editing.commitEditingCell}
              onCancelEditing={editing.cancelEditingCell}
              onOpenContextMenu={onOpenContextMenu}
              pendingValues={pendingValuesOf(pending, rows[idx], keyColumns)}
              isDeleted={isRowDeleted(pending, rows[idx], keyColumns)}
              columnWidths={columnWidths}
              onOpenViewer={onOpenViewer}
              links={links}
            />
          ))}
          {isVirtual && bottomHeight > 0 && <Spacer height={bottomHeight} colSpan={colSpan} />}
        </>
      )}
    </tbody>
  );
};
