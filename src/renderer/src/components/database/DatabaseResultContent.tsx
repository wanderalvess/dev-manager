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
import { ScriptResultList } from './ScriptResultList';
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
  onOpenFromHistory: React.ComponentProps<typeof DatabaseHistoryPanel>['onOpenSql'];
  onInsertInto: (table: string, values: Record<string, string>) => void;
  onSaveSnippet: React.ComponentProps<typeof DatabaseHistoryPanel>['onSaveSnippet'];
}

/** Conteúdo da aba de resultado escolhida: grade, Explain Plan, Statement Tracer, travas ou histórico. */
export const DatabaseResultContent: React.FC<DatabaseResultContentProps> = ({
  query, connection, sql, setSql, historyState, rowActions, links, onRunInOtherTab, onOpenInOtherTab, onOpenFromHistory, onInsertInto, onSaveSnippet
}) => {
  const { view, mutations, script } = query;
  switch (query.activeResultTab) {
    case 'grid': {
      const grid = (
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
      if (!script.steps) return grid;
      return (
        <div className="flex h-full min-h-0">
          <ScriptResultList
            steps={script.steps}
            selected={script.selected}
            isExecuting={query.isExecuting}
            onSelect={(index) => script.select(index, query.maxRows)}
            onContinue={(from) => void query.handleContinueScript(from)}
          />
          <div className="flex-1 min-w-0 min-h-0">{grid}</div>
        </div>
      );
    }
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
          connection={connection}
          copyFeedback={view.copyFeedback}
          onCopySql={view.copyCellToClipboard}
          onClearHistory={historyState.handleClearHistory}
          onOpenSql={onOpenFromHistory}
          onSaveSnippet={onSaveSnippet}
        />
      );
  }
};
