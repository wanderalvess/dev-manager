import { useMemo, useState } from 'react';
import type { QueryResult } from '../../../../shared/types';
import { useCopyToClipboard } from '../useCopyToClipboard';
import { showToast } from '../../components/ToastHost';
import { detectColumnDataTypes, processQueryRows, hasActiveQueryFilters } from '../../utils/databaseResultsUtils';
import { createGridFormat, toBrazilianDate } from '../../utils/gridCellText';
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

  // Como cada valor aparece na tela: a busca, a cópia e a exportação usam o mesmo texto
  const format = useMemo(
    () => createGridFormat(columnTypesOf(source.editableTable), literalContextFor(source.dialect).convertIsoDates),
    [source.editableTable, source.dialect]
  );

  // Detecção de tipo de dado por coluna (lógica pura em utils/databaseResultsUtils.ts)
  const columnDataTypes = useMemo<Record<string, 'number' | 'date' | 'boolean' | 'object' | 'string'>>(() => {
    if (!queryResult || !queryResult.columns || !queryResult.rows) return {};
    return detectColumnDataTypes(queryResult.columns, queryResult.rows);
  }, [queryResult]);

  // Linhas processadas com busca global, filtros por coluna e ordenação
  const processedRows = useMemo(
    () => processQueryRows(queryResult, { searchTerm, columnFilters, sortConfig, columnDataTypes, textOf: format.text }),
    [queryResult, searchTerm, columnFilters, sortConfig, columnDataTypes, format]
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
    const filterText = val === null || val === undefined ? '[null]' : format.text(col, val);
    setColumnFilters((prev) => ({
      ...prev,
      [col]: filterText
    }));
    setCellContextMenu(null);
  };

  /** Exporta as linhas exibidas (já com busca, filtros e ordenação aplicados) no formato escolhido. */
  const handleExport = (target: ExportFormat) => {
    if (!queryResult || !queryResult.columns || processedRows.length === 0) return;
    const columns = queryResult.columns;
    const numeric = new Set(columns.filter((c) => columnDataTypes[c] === 'number'));
    const meta = EXPORT_FORMATS.find((f) => f.id === target);
    if (!meta) return;

    let content: BlobPart;
    if (target === 'xlsx') content = buildXlsx(columns, processedRows, { numericColumns: numeric, localDate: format.localDate }) as BlobPart;
    else if (target === 'json') content = buildJsonContent(columns, processedRows);
    else if (target === 'sql') {
      const table = source.editableTable;
      const ctx = literalContextFor(source.dialect);
      const name = table ? foldIdentifier(table.name, ctx.dialect) : UNKNOWN_TABLE;
      content = rowsToInsertScript(name, processedRows, columns, columnTypesOf(table), ctx);
    } else if (target === 'csv-br') {
      const dateText = (column: string, value: unknown) => {
        const local = format.localDate(column, value);
        return local && toBrazilianDate(local);
      };
      content = buildCsvContent(columns, processedRows, { delimiter: ';', bom: true, decimalCommaColumns: numeric, dateText });
    } else content = buildCsvContent(columns, processedRows, { dateText: format.localDate });

    downloadBlob(content, exportFileName(meta.extension), meta.mime);
  };

  const handleCopyCell = async (value: any, cellKey?: string, columnName?: string) => {
    const formatted = format.text(columnName ?? '', value);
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
    format,
    processedRows,
    hasActiveFilters,
    handleClearAllFilters,
    handleToggleSort,
    handleFilterByCellValue,
    handleExport,
    handleCopyCell
  };
}
