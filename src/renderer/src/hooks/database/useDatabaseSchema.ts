import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DatabaseConnectionConfig, TableColumnInfo } from '../../../../shared/types';
import { connectionSignature, readTables, shouldAutoLoadTables, storeTables } from '../../utils/databaseSchemaCache';
import { dropRelations } from '../../utils/schemaRelationsCache';

const NO_TABLES: string[] = [];
const NO_COLUMNS: Record<string, TableColumnInfo[]> = {};

/**
 * Tabelas do schema e navegador de colunas, com cache POR CONEXÃO: alternar entre abas de bancos diferentes não
 * recarrega a lista nem mistura colunas de tabelas de mesmo nome em bancos distintos.
 */
export function useDatabaseSchema(activeConnection: DatabaseConnectionConfig | null, activeConnectionId: string) {
  // As listas ficam em databaseSchemaCache; este contador só pede um novo render quando uma delas muda
  const [, setTablesVersion] = useState(0);
  const [columnsByConn, setColumnsByConn] = useState<Record<string, Record<string, TableColumnInfo[]>>>({});
  const [tableFilter, setTableFilter] = useState<string>('');
  const [loadingByConn, setLoadingByConn] = useState<Record<string, boolean>>({});
  const [expandedTable, setExpandedTable] = useState<string | null>(null);
  const [isLoadingColumns, setIsLoadingColumns] = useState<Record<string, boolean>>({});
  const inFlight = useRef(new Set<string>());

  const entry = readTables(activeConnectionId);
  const tables = entry?.tables ?? NO_TABLES;
  const tablesError = entry?.error ?? null;
  const tableColumns = columnsByConn[activeConnectionId] ?? NO_COLUMNS;

  const setTableColumns = useCallback<React.Dispatch<React.SetStateAction<Record<string, TableColumnInfo[]>>>>(
    (updater) => {
      setColumnsByConn((prev) => {
        const current = prev[activeConnectionId] ?? NO_COLUMNS;
        const next = typeof updater === 'function' ? updater(current) : updater;
        return { ...prev, [activeConnectionId]: next };
      });
    },
    [activeConnectionId]
  );

  const loadTables = useCallback(async (connection: DatabaseConnectionConfig) => {
    const key = connection.id;
    const signature = connectionSignature(connection);
    if (!window.electronAPI?.listDbTables || inFlight.current.has(signature)) return;
    inFlight.current.add(signature);
    // Falha ao recarregar não apaga a lista que já estava na tela (a não ser que seja de outro servidor ou usuário)
    const previous = () => (readTables(key)?.signature === signature ? readTables(key)!.tables : []);
    setLoadingByConn((prev) => ({ ...prev, [key]: true }));
    try {
      const { tables: list, error } = await window.electronAPI.listDbTables(connection);
      storeTables(connection, error ? previous() : list || [], error ?? null);
    } catch (err) {
      console.error('Erro ao carregar tabelas:', err);
      storeTables(connection, previous(), err instanceof Error ? err.message : String(err));
    } finally {
      inFlight.current.delete(signature);
      setLoadingByConn((prev) => ({ ...prev, [key]: false }));
      setTablesVersion((v) => v + 1);
    }
  }, []);

  const fetchTables = useCallback(async () => {
    if (activeConnection) await loadTables(activeConnection);
  }, [activeConnection, loadTables]);

  useEffect(() => {
    if (activeConnection && shouldAutoLoadTables(activeConnection)) void loadTables(activeConnection);
  }, [activeConnection, loadTables]);

  /** Um CREATE/ALTER/DROP rodou no editor: a lista e as colunas guardadas podem estar velhas. */
  const refreshAfterDdl = useCallback(
    (connection: DatabaseConnectionConfig) => {
      setColumnsByConn((prev) => ({ ...prev, [connection.id]: NO_COLUMNS }));
      setExpandedTable(null);
      dropRelations(connection.id);
      void loadTables(connection);
    },
    [loadTables]
  );

  // Trocou de conexão: filtro e tabela expandida são da conexão anterior
  useEffect(() => {
    setTableFilter('');
    setExpandedTable(null);
  }, [activeConnectionId]);

  const handleToggleTableExpand = async (tableName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (expandedTable === tableName) {
      setExpandedTable(null);
      return;
    }
    setExpandedTable(tableName);
    if (!tableColumns[tableName] && activeConnection && window.electronAPI?.getDbTableColumns) {
      setIsLoadingColumns((prev) => ({ ...prev, [tableName]: true }));
      try {
        const { columns: cols, error } = await window.electronAPI.getDbTableColumns(activeConnection, tableName);
        // Falha não entra no cache: reexpandir a tabela tenta de novo.
        if (!error) setTableColumns((prev) => ({ ...prev, [tableName]: cols || [] }));
      } catch (err) {
        console.error('Erro ao carregar colunas da tabela:', err);
      } finally {
        setIsLoadingColumns((prev) => ({ ...prev, [tableName]: false }));
      }
    }
  };

  const filteredTables = useMemo(() => {
    if (!tableFilter) return tables;
    return tables.filter((t) => t.toLowerCase().includes(tableFilter.toLowerCase()));
  }, [tables, tableFilter]);

  return {
    tables,
    tablesError,
    filteredTables,
    tableFilter,
    setTableFilter,
    isLoadingTables: !!loadingByConn[activeConnectionId],
    expandedTable,
    tableColumns,
    setTableColumns,
    isLoadingColumns,
    setIsLoadingColumns,
    fetchTables,
    refreshAfterDdl,
    handleToggleTableExpand
  };
}
