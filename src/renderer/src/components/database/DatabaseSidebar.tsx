import React from 'react';
import { Compass } from 'lucide-react';
import { DatabaseConnectionConfig, DatabaseType, DbObjectInfo, DbObjectType, TableColumnInfo } from '../../../../shared/types';
import type { ExplorerObjectType } from '../../hooks/database/useDatabaseObjects';
import { useDatabaseSidebarRenderLimit } from '../../hooks/database/useDatabaseSidebarRenderLimit';
import { SideListAction, SideListHeader, SideListRail } from '../ui/SideList';
import { DatabaseSidebarConnectionList } from './sidebar/DatabaseSidebarConnectionList';
import { DatabaseSidebarTableExplorer } from './sidebar/DatabaseSidebarTableExplorer';
import { DatabaseSidebarResizer } from './sidebar/DatabaseSidebarResizer';
import type { DatabaseTableActions } from '../../hooks/database/useDatabaseTableActions';
import type { TableShortcutsState } from '../../hooks/database/useTableShortcuts';

export interface DatabaseSidebarProps {
  connections: DatabaseConnectionConfig[];
  activeConnectionId: string;
  setActiveConnectionId: (id: string) => void;
  onOpenCreateModal: () => void;
  onOpenEditModal: (conn: DatabaseConnectionConfig) => void;
  onOpenDuplicateModal: (conn: DatabaseConnectionConfig) => void;
  onDeleteConnection: (id: string) => void;
  tables: string[];
  tablesError?: string | null;
  filteredTables: string[];
  tableFilter: string;
  setTableFilter: (val: string) => void;
  isLoadingTables: boolean;
  onFetchTables: () => void;
  expandedTable: string | null;
  tableColumns: Record<string, TableColumnInfo[]>;
  isLoadingColumns: Record<string, boolean>;
  onToggleTableExpand: (tbl: string, e: React.MouseEvent) => void;
  /** O que fazer com uma tabela: ver dados, inserir, gerar SQL, copiar DDL... */
  tableActions: DatabaseTableActions;
  shortcuts: TableShortcutsState;
  onOpenTour: () => void;
  activeConnection: DatabaseConnectionConfig | null;
  getDbBadge: (type: DatabaseType) => React.ReactNode;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  width: number;
  onResize: (width: number) => void;
  objectType: ExplorerObjectType;
  onObjectTypeChange: (type: ExplorerObjectType) => void;
  objectsOfType: DbObjectInfo[];
  objectsError: string | null;
  objectCounts: Partial<Record<DbObjectType, number>>;
  isLoadingObjects: boolean;
  onFetchObjects: () => void;
}

export const DatabaseSidebar: React.FC<DatabaseSidebarProps> = ({
  connections,
  activeConnectionId,
  setActiveConnectionId,
  onOpenCreateModal,
  onOpenEditModal,
  onOpenDuplicateModal,
  onDeleteConnection,
  tables,
  tablesError,
  filteredTables,
  tableFilter,
  setTableFilter,
  isLoadingTables,
  onFetchTables,
  expandedTable,
  tableColumns,
  isLoadingColumns,
  onToggleTableExpand,
  tableActions,
  shortcuts,
  onOpenTour,
  activeConnection,
  getDbBadge,
  isCollapsed = false,
  onToggleCollapse,
  width,
  onResize,
  objectType,
  onObjectTypeChange,
  objectsOfType,
  objectsError,
  objectCounts,
  isLoadingObjects,
  onFetchObjects
}) => {
  const pagination = useDatabaseSidebarRenderLimit(filteredTables);

  if (isCollapsed) {
    return (
      <SideListRail
        label="Conexões e tabelas"
        onExpand={() => onToggleCollapse?.()}
        onNew={{ label: 'Nova conexão', onClick: onOpenCreateModal }}
        current={activeConnection?.name}
      />
    );
  }

  return (
    <aside style={{ width }} className="relative bg-card border-r border-border flex flex-col shrink-0" data-tour="connections-sidebar">
      <DatabaseSidebarResizer width={width} onResize={onResize} />
      <SideListHeader
        title="Conexões"
        onNew={{ label: 'Nova conexão', onClick: onOpenCreateModal, tourId: 'new-connection-button' }}
        actions={<SideListAction label="Ver o tour desta tela" icon={<Compass />} onClick={onOpenTour} />}
        onCollapse={onToggleCollapse}
      />
      <DatabaseSidebarConnectionList
        connections={connections}
        activeConnectionId={activeConnectionId}
        setActiveConnectionId={setActiveConnectionId}
        onOpenCreateModal={onOpenCreateModal}
        onOpenEditModal={onOpenEditModal}
        onOpenDuplicateModal={onOpenDuplicateModal}
        onDeleteConnection={onDeleteConnection}
        getDbBadge={getDbBadge}
      />
      <DatabaseSidebarTableExplorer
        tables={tables}
        tablesError={tablesError}
        filteredTables={filteredTables}
        tableFilter={tableFilter}
        setTableFilter={setTableFilter}
        isLoadingTables={isLoadingTables}
        onFetchTables={onFetchTables}
        expandedTable={expandedTable}
        tableColumns={tableColumns}
        isLoadingColumns={isLoadingColumns}
        onToggleTableExpand={onToggleTableExpand}
        actions={tableActions}
        shortcuts={shortcuts}
        activeConnection={activeConnection}
        objectType={objectType}
        onObjectTypeChange={onObjectTypeChange}
        objectsOfType={objectsOfType}
        objectsError={objectsError}
        objectCounts={objectCounts}
        isLoadingObjects={isLoadingObjects}
        onFetchObjects={onFetchObjects}
        visibleTables={pagination.visibleTables}
        hasMoreTables={pagination.hasMoreTables}
        showMoreTables={pagination.showMoreTables}
        handleTablesScroll={pagination.handleTablesScroll}
      />
    </aside>
  );
};
