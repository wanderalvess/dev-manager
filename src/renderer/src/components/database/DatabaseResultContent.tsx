import React from 'react';
import type { DatabaseConnectionConfig } from '../../../../shared/types';
import type { useDatabaseHistory } from '../../hooks/database/useDatabaseHistory';
import type { useDatabaseQuery } from '../../hooks/database/useDatabaseQuery';
import type { GridLinks } from '../../hooks/database/useRecordLinks';
import type { GridRowActions } from '../../hooks/database/useWorkspaceRecords';
import { DatabaseExplainPanel } from './DatabaseExplainPanel';
import { DatabaseHistoryPanel } from './DatabaseHistoryPanel';
import { LocksPanel } from './locks/LocksPanel';
import { ResultsDataGrid } from './ResultsDataGrid';
import { StatementTracerPanel } from './StatementTracerPanel';

interface DatabaseResultContentProps {
  query: ReturnType<typeof useDatabaseQuery>;
  connection: DatabaseConnectionConfig;
  sql: string;
  setSql: (sql: string) => void;
  historyState: ReturnType<typeof useDatabaseHistory>;
  rowActions: GridRowActions;
  links: GridLinks;
  onRunInOtherTab: (sql: string) => void;
  /** Abre um comando em outra aba, sem executar. */
  onOpenInOtherTab: (sql: string) => void;
  onInsertInto: (table: string, values: Record<string, string>) => void;
  onSaveSnippet: React.ComponentProps<typeof DatabaseHistoryPanel>['onSaveSnippet'];
}

/** Conteúdo da aba de resultado escolhida: grade, Explain Plan, Statement Tracer, travas ou histórico. */
export const DatabaseResultContent: React.FC<DatabaseResultContentProps> = ({
  query, connection, sql, setSql, historyState, rowActions, links, onRunInOtherTab, onOpenInOtherTab, onInsertInto, onSaveSnippet
}) => {
  const { view, mutations } = query;
  switch (query.activeResultTab) {
    case 'grid':
      return (
        <ResultsDataGrid
          queryResult={query.queryResult}
          isExecuting={query.isExecuting}
          processedRows={view.processedRows}
          searchTerm={view.searchTerm}
          setSearchTerm={view.setSearchTerm}
          columnFilters={view.columnFilters}
          setColumnFilters={view.setColumnFilters}
          sortConfig={view.sortConfig}
          onToggleSort={view.handleToggleSort}
          hasActiveFilters={view.hasActiveFilters}
          onClearAllFilters={view.handleClearAllFilters}
          columnDataTypes={view.columnDataTypes}
          format={view.format}
          selectedRowIndex={view.selectedRowIndex}
          setSelectedRowIndex={view.setSelectedRowIndex}
          activeColumnMenu={view.activeColumnMenu}
          setActiveColumnMenu={view.setActiveColumnMenu}
          cellContextMenu={view.cellContextMenu}
          setCellContextMenu={view.setCellContextMenu}
          onCopyCell={view.handleCopyCell}
          onFilterByCellValue={view.handleFilterByCellValue}
          editableTableName={query.editableTable?.name || null}
          editableColumns={query.editableTable?.columns || []}
          isMutatingRow={mutations.isMutatingRow}
          onInsertRow={mutations.stageInsertRow}
          onUpdateCell={mutations.stageUpdateCell}
          onDeleteRow={mutations.stageDeleteRow}
          pending={mutations.pending}
          keyColumns={mutations.keyColumns}
          onApplyPending={mutations.applyPending}
          onDiscardPending={mutations.discardPending}
          onUnstageInsert={mutations.unstageInsertRow}
          connection={connection}
          resultSql={query.resultSql}
          onRunSql={onRunInOtherTab}
          onInsertInto={onInsertInto}
          rowActions={rowActions}
          links={links}
        />
      );
    case 'explain':
      return <DatabaseExplainPanel explainResult={query.explainResult} sql={sql} connection={connection} onRunSql={onRunInOtherTab} />;
    case 'tracer':
      return (
        <StatementTracerPanel
          activeConnection={connection}
          onSelectSql={(newSql) => {
            setSql(newSql);
            query.setActiveResultTab('grid');
          }}
        />
      );
    case 'locks':
      return <LocksPanel connection={connection} onOpenSql={onOpenInOtherTab} />;
    default:
      return (
        <DatabaseHistoryPanel
          history={historyState.history}
          copyFeedback={view.copyFeedback}
          onCopySql={view.copyCellToClipboard}
          onClearHistory={historyState.handleClearHistory}
          onUseSql={setSql}
          onRunSql={(historySql) => {
            setSql(historySql);
            setTimeout(() => query.handleExecuteSql(historySql), 50);
          }}
          onSaveSnippet={onSaveSnippet}
        />
      );
  }
};
