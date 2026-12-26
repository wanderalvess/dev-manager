import { useState } from 'react';
import type { TableColumnInfo } from '../../../../shared/types';
import { castEditedValue, cellEditProblem, buildEmptyRowDraft, draftToInsertValues } from '../../utils/databaseMutationUtils';
import type { GridFormat } from '../../utils/gridCellText';
import { showToast } from '../../components/ToastHost';

export interface EditingCell {
  rowIndex: number;
  column: string;
  value: string;
}

interface UseResultsGridEditingArgs {
  isEditable: boolean;
  isMutatingRow: boolean;
  editableColumns: TableColumnInfo[];
  format: GridFormat;
  onInsertRow?: (values: Record<string, any>) => void;
  onUpdateCell?: (row: Record<string, any>, column: string, newValue: any) => void;
}

export function useResultsGridEditing({
  isEditable,
  isMutatingRow,
  editableColumns,
  format,
  onInsertRow,
  onUpdateCell
}: UseResultsGridEditingArgs) {
  const [editingCell, setEditingCell] = useState<EditingCell | null>(null);
  const [isAddingRow, setIsAddingRow] = useState(false);
  const [newRowDraft, setNewRowDraft] = useState<Record<string, string>>({});

  const columnByName = new Map((editableColumns || []).map((c) => [c.name, c]));

  const startAddingRow = () => {
    setNewRowDraft(buildEmptyRowDraft(editableColumns));
    setIsAddingRow(true);
  };

  const cancelAddingRow = () => {
    setIsAddingRow(false);
    setNewRowDraft({});
  };

  const confirmAddingRow = () => {
    if (!onInsertRow) return;
    const problem = Object.entries(newRowDraft).map(([name, text]) => cellEditProblem(text, columnByName.get(name))).find(Boolean);
    if (problem) {
      showToast(problem, 'error');
      return;
    }
    onInsertRow(draftToInsertValues(newRowDraft, editableColumns));
    setIsAddingRow(false);
    setNewRowDraft({});
  };

  const updateDraftField = (column: string, value: string) =>
    setNewRowDraft((prev) => ({ ...prev, [column]: value }));

  const startEditingCell = (rowIndex: number, column: string, currentValue: any) => {
    if (!isEditable || isMutatingRow) return;
    setEditingCell({ rowIndex, column, value: format.text(column, currentValue) });
  };

  const cancelEditingCell = () => setEditingCell(null);

  const changeEditingValue = (value: string) =>
    setEditingCell((prev) => (prev ? { ...prev, value } : prev));

  /** `currentValue`: o que a célula mostra agora (valor pendente, se houver, senão o original). */
  const commitEditingCell = (row: Record<string, any>, currentValue: any = row[editingCell?.column ?? '']) => {
    if (!editingCell || !onUpdateCell) return;
    const { column, value } = editingCell;
    if (value !== format.text(column, currentValue)) {
      const problem = cellEditProblem(value, columnByName.get(column));
      if (problem) {
        // Mantém a célula aberta: fechar jogaria fora o que a pessoa digitou
        showToast(problem, 'error');
        return;
      }
      // Voltar ao texto original devolve o próprio valor original, e a alteração deixa de estar pendente
      const isOriginal = row[column] !== null && row[column] !== undefined && value === format.text(column, row[column]);
      onUpdateCell(row, column, isOriginal ? row[column] : castEditedValue(value, columnByName.get(column)));
    }
    setEditingCell(null);
  };

  return {
    editingCell,
    isAddingRow,
    newRowDraft,
    startAddingRow,
    cancelAddingRow,
    confirmAddingRow,
    updateDraftField,
    startEditingCell,
    cancelEditingCell,
    changeEditingValue,
    commitEditingCell
  };
}
