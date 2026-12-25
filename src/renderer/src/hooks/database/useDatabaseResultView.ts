import { useMemo, useState } from 'react';
import type { QueryResult } from '../../../../shared/types';
import { useCopyToClipboard } from '../useCopyToClipboard';
import { showToast } from '../../components/ToastHost';
import { detectColumnDataTypes, processQueryRows, hasActiveQueryFilters } from '../../utils/databaseResultsUtils';
import { formatCellForCopy } from '../../utils/databaseCsvUtils';
import {
  EXPORT_FORMATS,
  buildCsvContent,
  buildJsonContent,
  buildXlsx,
  downloadBlob,
  exportFileName,
  type ExportFormat
} from '../../utils/databaseExportUtils';
import type { CellContextMenuState, EditableTableState, SortConfig } from '../../utils/dbPageTypes';
import type { SqlDialect } from '../../../../shared/sqlStatementUtils';
import { foldIdentifier } from '../../../../shared/sqlIdentifierUtils';
import { columnTypesOf, literalContextFor, UNKNOWN_TABLE } from '../../utils/sqlRowScript';
import { rowsToInsertScript } from '../../utils/sqlDmlBuilder';

/** Filtros, ordenação, seleção, menus, exportação CSV e cópia sobre o resultado atual. */
export function useDatabaseResultView(
  queryResult: QueryResult | null,
  source: { editableTable: EditableTableState | null; dialect?: SqlDialect }
) {
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [columnFilters, setColumnFilters] = useState<Record<string, string>>({});
  const [sortConfig, setSortConfig] = useState<SortConfig>(null);
  const [selectedRowIndex, setSelectedRowIndex] = useState<number | null>(null);
  const [activeColumnMenu, setActiveColumnMenu] = useState<string | null>(null);
  const [cellContextMenu, setCellContextMenu] = useState<CellContextMenuState | null>(null);
  const { copy: copyCellToClipboard, copiedKey: copyFeedback } = useCopyToClipboard();

  // Detecção de tipo de dado por coluna (lógica pura em utils/databaseResultsUtils.ts)
  const columnDataTypes = useMemo<Record<string, 'number' | 'date' | 'boolean' | 'object' | 'string'>>(() => {
    if (!queryResult || !queryResult.columns || !queryResult.rows) return {};
    return detectColumnDataTypes(queryResult.columns, queryResult.rows);
  }, [queryResult]);

  // Linhas processadas com busca global, filtros por coluna e ordenação
  const processedRows = useMemo(
    () => processQueryRows(queryResult, { searchTerm, columnFilters, sortConfig, columnDataTypes }),
    [queryResult, searchTerm, columnFilters, sortConfig, columnDataTypes]
  );

  const hasActiveFilters = useMemo(
    () => hasActiveQueryFilters(searchTerm, sortConfig, columnFilters),
    [searchTerm, sortConfig, columnFilters]
  );

  const handleClearAllFilters = () => {
    setSearchTerm('');
    setColumnFilters({});
    setSortConfig(null);
    setSelectedRowIndex(null);
    setActiveColumnMenu(null);
    setCellContextMenu(null);
  };

  /** Sem direção (clique no cabeçalho), alterna: crescente, decrescente, sem ordem. O menu da coluna diz qual quer. */
  const handleToggleSort = (column: string, direction?: 'asc' | 'desc') => {
    setSortConfig((prev) => {
      if (direction) return { column, direction };
      if (!prev || prev.column !== column) {
        return { column, direction: 'asc' };
      }
      if (prev.direction === 'asc') {
        return { column, direction: 'desc' };
      }
      return null;
    });
  };

  const handleFilterByCellValue = (col: string, val: any) => {
    const filterText = val === null || val === undefined ? '[null]' : String(val);
    setColumnFilters((prev) => ({
      ...prev,
      [col]: filterText
    }));
    setCellContextMenu(null);
  };

  /** Exporta as linhas exibidas (já com busca, filtros e ordenação aplicados) no formato escolhido. */
  const handleExport = (format: ExportFormat) => {
    if (!queryResult || !queryResult.columns || processedRows.length === 0) return;
    const columns = queryResult.columns;
    const numeric = new Set(columns.filter((c) => columnDataTypes[c] === 'number'));
    const meta = EXPORT_FORMATS.find((f) => f.id === format);
    if (!meta) return;

    let content: BlobPart;
    if (format === 'xlsx') content = buildXlsx(columns, processedRows, { numericColumns: numeric }) as BlobPart;
    else if (format === 'json') content = buildJsonContent(columns, processedRows);
    else if (format === 'sql') {
      const table = source.editableTable;
      const ctx = literalContextFor(source.dialect);
      const name = table ? foldIdentifier(table.name, ctx.dialect) : UNKNOWN_TABLE;
      content = rowsToInsertScript(name, processedRows, columns, columnTypesOf(table), ctx);
    } else if (format === 'csv-br') content = buildCsvContent(columns, processedRows, { delimiter: ';', bom: true, decimalCommaColumns: numeric });
    else content = buildCsvContent(columns, processedRows);

    downloadBlob(content, exportFileName(meta.extension), meta.mime);
  };

  const handleCopyCell = async (text: any, cellKey?: string, columnName?: string) => {
    const formatted = formatCellForCopy(text);
    if (!(await copyCellToClipboard(formatted, cellKey || 'Copiado!'))) return;
    const preview = formatted.length > 35 ? `${formatted.slice(0, 32)}...` : (formatted || '[vazio]');
    const label = columnName ? `Coluna [${columnName}]: ` : '';
    showToast(`${label}Valor copiado ("${preview}")`, 'success');
  };

  return {
    searchTerm,
    setSearchTerm,
    columnFilters,
    setColumnFilters,
    sortConfig,
    selectedRowIndex,
    setSelectedRowIndex,
    activeColumnMenu,
    setActiveColumnMenu,
    cellContextMenu,
    setCellContextMenu,
    copyCellToClipboard,
    copyFeedback,
    columnDataTypes,
    processedRows,
    hasActiveFilters,
    handleClearAllFilters,
    handleToggleSort,
    handleFilterByCellValue,
    handleExport,
    handleCopyCell
  };
}
