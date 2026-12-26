import React, { useCallback, useRef, useState } from 'react';
import type { DatabaseConnectionConfig, DbObjectType, TableColumnInfo } from '../../../../shared/types';
import { showToast } from '../../components/ToastHost';
import { activeTab, placeSql, type QueryTabsState } from '../../utils/queryTabsUtils';
import {
  buildCountSql,
  buildDeleteTemplate,
  buildInsertTemplate,
  buildSelectSql,
  buildSelectTemplate,
  buildUpdateTemplate,
  isDisposableSql
} from '../../utils/sqlDmlBuilder';
import { copyText } from '../useCopyToClipboard';
import type { RecordTarget } from './useRecordForm';
import type { CodeTarget } from '../../components/database/code/CodeModal';

/** Pedido da página para a aba de consulta que está (ou acabou de ficar) ativa: ela é dona do editor, da sessão e do resultado. */
export interface WorkspaceRequest {
  id: number;
  tabId: string;
  action: { kind: 'run'; sql: string } | { kind: 'insert-text'; text: string } | { kind: 'record'; target: RecordTarget };
}

/**
 * `keepCurrent`: nunca troca o SQL da aba atual; se outra aba já tem esta consulta, volta para ela.
 * `connectionId`: abre na conexão indicada em vez da atual. Devolve falso quando não coube outra aba.
 */
export type OpenSql = (sql: string, run: boolean, options?: { keepCurrent?: boolean; connectionId?: string }) => boolean;

export type SqlTemplateKind = 'select' | 'insert' | 'update' | 'delete';

const TEMPLATES = { select: buildSelectTemplate, insert: buildInsertTemplate, update: buildUpdateTemplate, delete: buildDeleteTemplate };

interface UseDatabaseTableActionsParams {
  connection: DatabaseConnectionConfig | null;
  tabsState: QueryTabsState;
  setTabsState: React.Dispatch<React.SetStateAction<QueryTabsState>>;
  /** Alterações da grade ainda não gravadas numa aba: o resultado dela não pode ser trocado. */
  gridPendingOf: (tabId: string) => number;
  tableColumns: Record<string, TableColumnInfo[]>;
  setTableColumns: React.Dispatch<React.SetStateAction<Record<string, TableColumnInfo[]>>>;
  openSpec: (name: string, type: DbObjectType, tab?: 'ddl') => void;
  openCompare: (table: string) => void;
  openStructure: (table?: string) => void;
  openCode: (target: CodeTarget) => void;
  openImport: (table: string, columns?: TableColumnInfo[]) => void;
  openDiagram: (table: string) => void;
}

export type DatabaseTableActions = ReturnType<typeof useDatabaseTableActions>['actions'];

/** O que dá para fazer com uma tabela a partir da lateral: ver dados, inserir, gerar SQL, copiar nome, colunas e DDL. */
export function useDatabaseTableActions({
  connection,
  tabsState,
  setTabsState,
  gridPendingOf,
  tableColumns,
  setTableColumns,
  openSpec,
  openCompare,
  openStructure,
  openCode,
  openImport,
  openDiagram
}: UseDatabaseTableActionsParams) {
  const [request, setRequest] = useState<WorkspaceRequest | null>(null);
  const nextId = useRef(1);

  const send = useCallback((tabId: string, action: WorkspaceRequest['action']) => {
    setRequest({ id: nextId.current++, tabId, action });
  }, []);

  /** Põe o SQL no editor sem apagar o que a pessoa escreveu e, se `run`, executa. */
  const openSql: OpenSql = (sql, run, { keepCurrent = false, connectionId = connection?.id } = {}) => {
    if (!connectionId) return false;
    const current = activeTab(tabsState);
    const canReplace = !keepCurrent && gridPendingOf(current?.id ?? '') === 0 && isDisposableSql(current?.sql ?? '');
    const placed = placeSql(tabsState, { connectionId, sql, canReplace, reuseSame: keepCurrent });
    if (!placed.tabId) {
      showToast('Limite de abas atingido: feche uma aba para abrir outra consulta.', 'info');
      return false;
    }
    setTabsState(placed.state);
    if (placed.placement === 'appended') showToast('Limite de abas atingido: o comando foi para o fim do texto desta aba.', 'info');
    if (run && gridPendingOf(placed.tabId) === 0) send(placed.tabId, { kind: 'run', sql });
    return true;
  };

  const sendToActive = (action: WorkspaceRequest['action']) => {
    const current = activeTab(tabsState);
    if (current) send(current.id, action);
  };

  const loadColumns = async (table: string): Promise<TableColumnInfo[]> => {
    if (tableColumns[table]) return tableColumns[table];
    if (!connection || !window.electronAPI?.getDbTableColumns) return [];
    try {
      const { columns, error } = await window.electronAPI.getDbTableColumns(connection, table);
      if (error || columns.length === 0) {
        showToast(`Não foi possível ler as colunas de ${table}${error ? `: ${error}` : '.'}`, 'error');
        return [];
      }
      setTableColumns((prev) => ({ ...prev, [table]: columns }));
      return columns;
    } catch (err) {
      showToast(`Não foi possível ler as colunas de ${table}: ${err instanceof Error ? err.message : String(err)}`, 'error');
      return [];
    }
  };

  const copy = async (text: string, label: string) => {
    if (await copyText(text)) showToast(`${label} na área de transferência.`, 'success');
    else showToast('Não foi possível copiar. Selecione o texto e use Ctrl+C.', 'error');
  };

  const actions = {
    viewData: (table: string) => connection && openSql(buildSelectSql(table, connection.type), true),
    countRows: (table: string) => connection && openSql(buildCountSql(table, connection.type), true),
    insertRecord: (table: string, values?: Record<string, string>) =>
      sendToActive({ kind: 'record', target: { table, mode: 'insert', values, columns: tableColumns[table] } }),
    generateSql: async (table: string, kind: SqlTemplateKind) => {
      const columns = await loadColumns(table);
      if (connection && columns.length > 0) openSql(TEMPLATES[kind](table, columns, connection.type), false);
    },
    insertText: (text: string) => sendToActive({ kind: 'insert-text', text }),
    copyName: (name: string) => copy(name, 'Nome'),
    copyColumns: async (table: string) => {
      const columns = await loadColumns(table);
      if (columns.length > 0) await copy(columns.map((c) => c.name).join(', '), `${columns.length} colunas de ${table}`);
    },
    copyDdl: async (name: string, type: DbObjectType) => {
      if (!connection || !window.electronAPI?.getDbObjectDdl) return;
      const result = await window.electronAPI
        .getDbObjectDdl(connection, type, name)
        .catch((err) => ({ success: false, ddl: undefined, error: String(err?.message ?? err) }));
      if (result.success && result.ddl && (await copyText(result.ddl))) showToast(`DDL de ${name} na área de transferência.`, 'success');
      // Sem DDL ou sem área de transferência: abre o painel, que mostra o motivo ou o texto para selecionar
      else openSpec(name, type, 'ddl');
    },
    describe: (name: string, type: DbObjectType) => openSpec(name, type),
    compare: openCompare,
    compareStructure: openStructure,
    importFile: (table: string) => openImport(table, tableColumns[table]),
    openCode,
    openDiagram,
    findInCode: (name: string) => openCode({ tab: 'search', text: name })
  };

  return { request, openSql, actions };
}
