import React, { useCallback, useEffect, useRef } from 'react';
import type { DatabaseConnectionConfig, SqlSnippet, TableColumnInfo } from '../../../../shared/types';
import { foldIdentifier } from '../../../../shared/sqlIdentifierUtils';
import type { QueryTab } from '../../utils/queryTabsUtils';
import { useDatabaseQuery } from '../../hooks/database/useDatabaseQuery';
import { useDatabaseHistory } from '../../hooks/database/useDatabaseHistory';
import { useDatabaseSnippets } from '../../hooks/database/useDatabaseSnippets';
import { SqlEditorArea } from './SqlEditorArea';
import { SaveSnippetModal } from './SaveSnippetModal';
import { BindVariablesModal } from './BindVariablesModal';
import { getDbBadge } from './DatabaseBadge';
import { DatabaseResultsHeader } from './DatabaseResultsHeader';
import { DatabaseResultContent } from './DatabaseResultContent';
import { DatabaseMaximizedBar } from './DatabaseMaximizedBar';
import type { MonacoSqlEditorHandle } from './sqleditor/MonacoSqlEditor';
import { RecordFormModal } from './record/RecordFormModal';
import { RecordUsageModal } from './record/RecordUsageModal';
import { useRecordLinks } from '../../hooks/database/useRecordLinks';
import { useWorkspaceRecords } from '../../hooks/database/useWorkspaceRecords';
import { useWorkspaceRequest } from '../../hooks/database/useWorkspaceRequest';
import type { CompareSubject } from '../../hooks/database/useTableCompare';
import type { OpenSql, WorkspaceRequest } from '../../hooks/database/useDatabaseTableActions';
import { useTabActivity } from '../../hooks/app/useTabActivity';

export interface WorkspaceStatus {
  /** Alterações do grid ainda não aplicadas. */
  gridPending: number;
  /** Comandos da transação manual ainda sem commit/rollback. */
  txPending: number;
}

export interface DatabaseWorkspaceProps {
  tab: QueryTab;
  connection: DatabaseConnectionConfig;
  onSqlChange: (sql: string) => void;
  /** Schema da conexão ATIVA da página (só vale para o workspace visível). */
  tables: string[];
  tableColumns: Record<string, TableColumnInfo[]>;
  setTableColumns: React.Dispatch<React.SetStateAction<Record<string, TableColumnInfo[]>>>;
  customSnippets: SqlSnippet[];
  setCustomSnippets: React.Dispatch<React.SetStateAction<SqlSnippet[]>>;
  historyState: ReturnType<typeof useDatabaseHistory>;
  layout: {
    isEditorMaximized: boolean;
    setEditorMaximized: (value: boolean | ((prev: boolean) => boolean)) => void;
    isSidebarCollapsed: boolean;
    toggleSidebar: () => void;
  };
  onOpenBackups: () => void;
  onDescribeObject: (name: string) => void;
  onStatusChange: (tabId: string, status: WorkspaceStatus) => void;
  /** Ação pedida pela lateral para esta aba (executar, inserir texto no cursor, abrir o formulário). */
  request: WorkspaceRequest | null;
  /** Põe um SQL no editor (em outra aba, se esta tiver algo escrito) e, se `run`, executa. */
  onOpenSql: OpenSql;
  /** Uma tabela foi consultada nesta aba (entra em Recentes). */
  onTableUsed: (name: string) => void;
  onSchemaChanged: (connection: DatabaseConnectionConfig) => void;
  /** Compara o registro da grade com o de outra conexão ou filial. */
  onCompare: (subject: CompareSubject) => void;
}

/**
 * Uma aba de consulta completa: editor, resultado, sessão e transação PRÓPRIOS. Fica montada mesmo quando oculta, por
 * isso trocar de aba (ou de banco) não apaga o resultado de nenhuma outra e dá para comparar dados entre conexões.
 */
export const DatabaseWorkspace: React.FC<DatabaseWorkspaceProps> = ({
  tab,
  connection,
  onSqlChange,
  tables,
  tableColumns,
  setTableColumns,
  customSnippets,
  setCustomSnippets,
  historyState,
  layout,
  onOpenBackups,
  onDescribeObject,
  onStatusChange,
  request,
  onOpenSql,
  onTableUsed,
  onSchemaChanged,
  onCompare
}) => {
  const sqlRef = useRef(tab.sql);
  sqlRef.current = tab.sql;
  const setSql = useCallback(
    (value: string | ((prev: string) => string)) => {
      const next = typeof value === 'function' ? value(sqlRef.current) : value;
      sqlRef.current = next;
      onSqlChange(next);
    },
    [onSqlChange]
  );

  const query = useDatabaseQuery({
    sql: tab.sql,
    setSql,
    activeConnection: connection,
    activeConnectionId: connection.id,
    tableColumns,
    setTableColumns,
    historyState,
    onSchemaChanged
  });
  const { view, binds, mutations } = query;
  const editorRef = useRef<MonacoSqlEditorHandle>(null);
  const records = useWorkspaceRecords({
    connection,
    editableTable: query.editableTable,
    resultColumns: query.queryResult?.columns ?? [],
    keyColumns: mutations.keyColumns,
    gridPending: mutations.pendingCount,
    txMode: query.tx.mode,
    rerunLast: query.rerunLast,
    runStatement: query.runStatement,
    execute: query.tx.execute,
    onCompare: (name, row) => onCompare({ table: name, row })
  });
  const { links, index, table, usage, closeUsage } = useRecordLinks({
    connection,
    editableTable: query.editableTable,
    queryResult: query.queryResult,
    onOpen: (sql) => onOpenSql(sql, true, { keepCurrent: true })
  });
  const insertInto = (table: string, values: Record<string, string>) => records.open({ table, values, mode: 'insert' });

  useWorkspaceRequest(request, query, editorRef, records.open);

  const snippets = useDatabaseSnippets({
    customSnippets,
    setCustomSnippets,
    sql: tab.sql,
    setSql,
    activeConnection: connection,
    executeSql: query.handleExecuteSql
  });

  // Avisa a página quando há algo a perder: ela pede confirmação antes de fechar a aba
  const gridPending = mutations.pendingCount;
  const txPending = query.tx.state?.pendingStatements ?? 0;
  useEffect(() => {
    onStatusChange(tab.id, { gridPending, txPending });
  }, [tab.id, gridPending, txPending, onStatusChange]);

  useTabActivity('database', 'running', 'Consulta em execução', query.isExecuting);
  useTabActivity('database', 'unsaved', 'Alterações pendentes no banco', gridPending > 0 || txPending > 0);

  const usedTable = query.editableTable;
  const onTableUsedRef = useRef(onTableUsed);
  onTableUsedRef.current = onTableUsed;
  useEffect(() => {
    if (usedTable) onTableUsedRef.current(foldIdentifier(usedTable.name, connection.type));
  }, [usedTable, connection.type]);

  return (
    <main className="flex-1 flex flex-col overflow-hidden bg-background min-w-0">
      <SqlEditorArea
        editorRef={editorRef}
        sql={tab.sql}
        setSql={setSql}
        activeConnection={connection}
        isExecuting={query.isExecuting}
        onExecuteSql={query.handleExecuteSql}
        onExecuteScript={query.handleExecuteScript}
        isExplaining={query.isExplaining}
        onExplainPlan={query.handleExplainPlan}
        maxRows={query.maxRows}
        setMaxRows={query.setMaxRows}
        onOpenBindModal={binds.handleOpenBindModalManually}
        onOpenBackups={onOpenBackups}
        onOpenCreateSnippet={snippets.handleOpenCreateSnippet}
        customSnippets={customSnippets}
        onSelectSnippet={snippets.handleSelectSnippet}
        onExecuteSnippetDirectly={snippets.handleExecuteSnippetDirectly}
        onEditSnippet={snippets.handleOpenEditSnippet}
        onDeleteSnippet={snippets.handleDeleteCustomSnippet}
        tables={tables}
        tableColumns={tableColumns}
        setTableColumns={setTableColumns}
        getDbBadge={getDbBadge}
        isMaximized={layout.isEditorMaximized}
        setIsMaximized={layout.setEditorMaximized as React.Dispatch<React.SetStateAction<boolean>>}
        isSidebarCollapsed={layout.isSidebarCollapsed}
        onToggleSidebar={layout.toggleSidebar}
        onDescribeObject={onDescribeObject}
        transaction={
          query.tx.supported
            ? {
                mode: query.tx.mode,
                state: query.tx.state,
                isProduction: !!connection.isProduction,
                isReadOnly: !!connection.readOnly,
                onChangeMode: query.tx.changeMode,
                onCommit: query.tx.commit,
                onRollback: query.tx.rollback,
                onCancel: query.cancelExecution
              }
            : undefined
        }
      />

      {!layout.isEditorMaximized ? (
        <>
          <DatabaseResultsHeader
            activeTab={query.activeResultTab}
            onChangeTab={query.setActiveResultTab}
            historyCount={historyState.history.length}
            isExecuting={query.isExecuting}
            queryResult={query.queryResult}
            onExport={view.handleExport}
            onLoadMore={query.handleLoadMore}
            nextLimit={query.nextLimit}
          />
          {/* Conteúdo: Grid de Resultados, Explain, Tracer ou Histórico */}
          <div className="flex-1 overflow-auto bg-card/20" data-tour="results-panel">
            <DatabaseResultContent
              query={query}
              connection={connection}
              sql={tab.sql}
              setSql={setSql}
              historyState={historyState}
              rowActions={records.rowActions}
              links={links}
              onRunInOtherTab={(sql) => onOpenSql(sql, true)}
              onOpenInOtherTab={(sql) => onOpenSql(sql, false, { keepCurrent: true })}
              onOpenFromHistory={(sql, run, connectionId) => onOpenSql(sql, run, { connectionId })}
              onInsertInto={insertInto}
              onSaveSnippet={snippets.handleOpenCreateSnippet}
            />
          </div>
        </>
      ) : (
        <DatabaseMaximizedBar onRestore={() => layout.setEditorMaximized(false)} />
      )}

      {records.stack.map((target, i) => (
        <RecordFormModal
          key={i}
          target={target}
          connection={connection}
          txMode={query.tx.mode}
          runStatement={records.save}
          runLookup={records.lookup}
          onSaved={records.handleSaved}
          onSendToEditor={(sql) => {
            records.closeAll();
            onOpenSql(sql, false);
          }}
          onInsertInto={insertInto}
          onClose={records.close}
        />
      ))}

      {usage && index && (
        <RecordUsageModal connection={connection} index={index} table={table} column={usage.column} row={usage.row} onOpen={links.open} onClose={closeUsage} />
      )}

      {/* Modal de Salvar / Editar Consulta Personalizada */}
      <SaveSnippetModal
        isOpen={snippets.isSaveSnippetModalOpen}
        onClose={() => snippets.setIsSaveSnippetModalOpen(false)}
        editingSnippetId={snippets.editingSnippetId}
        snippetTitle={snippets.snippetTitle}
        setSnippetTitle={snippets.setSnippetTitle}
        snippetCategory={snippets.snippetCategory}
        setSnippetCategory={snippets.setSnippetCategory}
        snippetDesc={snippets.snippetDesc}
        setSnippetDesc={snippets.setSnippetDesc}
        snippetSql={snippets.snippetSql}
        setSnippetSql={snippets.setSnippetSql}
        onSave={snippets.handleSaveCustomSnippet}
      />

      {/* Modal de Variáveis de Bind (:PARAMETRO) */}
      <BindVariablesModal
        isOpen={binds.isBindModalOpen}
        onClose={() => binds.setIsBindModalOpen(false)}
        bindInputs={binds.bindInputs}
        setBindInputs={binds.setBindInputs}
        onConfirmExecute={binds.handleConfirmExecuteBinds}
        onSubstituteInline={binds.handleSubstituteBindsInline}
      />
    </main>
  );
};
