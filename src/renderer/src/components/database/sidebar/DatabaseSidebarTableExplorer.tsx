import React, { useState } from 'react';
import { AlertTriangle, Columns3, FileSearch, MoreHorizontal, RotateCw, Table } from 'lucide-react';
import { DatabaseConnectionConfig, DbObjectInfo, DbObjectType, TableColumnInfo } from '../../../../../shared/types';
import { EXPLORER_TYPE_OPTIONS, type ExplorerObjectType } from '../../../hooks/database/useDatabaseObjects';
import type { DatabaseTableActions } from '../../../hooks/database/useDatabaseTableActions';
import { SideListSearch } from '../../ui/SideList';
import { DbContextMenu } from '../DbContextMenu';
import type { TableShortcutsState } from '../../../hooks/database/useTableShortcuts';
import { DatabaseSidebarTableList } from './DatabaseSidebarTableList';
import { tableMenuEntries } from './tableMenuEntries';

interface DatabaseSidebarTableExplorerProps {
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
  actions: DatabaseTableActions;
  shortcuts: TableShortcutsState;
  activeConnection: DatabaseConnectionConfig | null;
  objectType: ExplorerObjectType;
  onObjectTypeChange: (type: ExplorerObjectType) => void;
  objectsOfType: DbObjectInfo[];
  objectsError: string | null;
  objectCounts: Partial<Record<DbObjectType, number>>;
  isLoadingObjects: boolean;
  onFetchObjects: () => void;
  // Estado de paginação fica no orquestrador para sobreviver ao recolher/expandir a sidebar.
  visibleTables: string[];
  hasMoreTables: boolean;
  showMoreTables: () => void;
  handleTablesScroll: (e: React.UIEvent<HTMLDivElement>) => void;
}

const ListError: React.FC<{ error: string; onRetry: () => void }> = ({ error, onRetry }) => (
  <div role="alert" className="p-2 text-center">
    <p className="text-2xs text-danger break-words whitespace-pre-wrap select-text">{error}</p>
    <button type="button" onClick={onRetry} className="mt-1.5 text-2xs text-primary font-bold hover:underline cursor-pointer">
      Tentar de novo
    </button>
  </div>
);

export const DatabaseSidebarTableExplorer: React.FC<DatabaseSidebarTableExplorerProps> = ({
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
  actions,
  shortcuts,
  activeConnection,
  objectType,
  onObjectTypeChange,
  objectsOfType,
  objectsError,
  objectCounts,
  isLoadingObjects,
  onFetchObjects,
  visibleTables,
  hasMoreTables,
  showMoreTables,
  handleTablesScroll
}) => {
  const showingTables = objectType === 'TABLE';
  const [menu, setMenu] = useState<{ name: string; type: DbObjectType; x: number; y: number } | null>(null);
  const typeLabel = EXPLORER_TYPE_OPTIONS.find((o) => o.type === objectType)?.label ?? 'Objetos';
  const countOf = (type: ExplorerObjectType) => (type === 'TABLE' ? tables.length : objectCounts[type]);

  return (
    <div className="flex-1 flex flex-col overflow-hidden" data-tour="table-explorer">
      <div className="p-2.5 border-b border-border/60 flex items-center justify-between">
        <div className="flex items-center space-x-1.5 min-w-0">
          <Table className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
          <select
            value={objectType}
            onChange={(e) => onObjectTypeChange(e.target.value as ExplorerObjectType)}
            aria-label="Tipo de objeto"
            className="min-w-0 bg-transparent text-[13px] font-semibold text-foreground focus:outline-hidden cursor-pointer"
          >
            {EXPLORER_TYPE_OPTIONS.map((o) => {
              const n = countOf(o.type);
              return (
                <option key={o.type} value={o.type}>
                  {o.label}
                  {n !== undefined ? ` (${n})` : ''}
                </option>
              );
            })}
          </select>
        </div>
        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={() => actions.openCode({ tab: 'search' })}
            disabled={!activeConnection}
            title="Buscar no código do banco e ver objetos inválidos"
            aria-label="Código do banco"
            className="p-1 hover:text-foreground text-muted-foreground rounded hover:bg-muted/50 transition disabled:opacity-50 cursor-pointer"
          >
            <FileSearch className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => actions.compareStructure()}
            disabled={!activeConnection}
            title="Comparar a estrutura das tabelas com outra base"
            aria-label="Comparar estrutura"
            className="p-1 hover:text-foreground text-muted-foreground rounded hover:bg-muted/50 transition disabled:opacity-50 cursor-pointer"
          >
            <Columns3 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={showingTables ? onFetchTables : onFetchObjects}
            disabled={(showingTables ? isLoadingTables : isLoadingObjects) || !activeConnection}
            title={showingTables ? 'Recarregar lista de tabelas' : `Recarregar ${typeLabel.toLowerCase()}`} aria-label={showingTables ? 'Recarregar lista de tabelas' : `Recarregar ${typeLabel.toLowerCase()}`}
            className="p-1 hover:text-foreground text-muted-foreground rounded hover:bg-muted/50 transition disabled:opacity-50 cursor-pointer"
          >
            <RotateCw className={`w-3 h-3 ${(showingTables ? isLoadingTables : isLoadingObjects) ? 'animate-spin text-primary' : ''}`} />
          </button>
        </div>
      </div>

      <div className="p-2 border-b border-border/40">
        <SideListSearch value={tableFilter} onChange={setTableFilter} placeholder={`Filtrar ${typeLabel.toLowerCase()}`} />
      </div>

      {showingTables && tablesError && tables.length > 0 && !isLoadingTables && (
        <p role="alert" className="flex items-start gap-1.5 px-2.5 py-1.5 border-b border-border/40 text-2xs text-warning select-text">
          <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" />
          <span className="min-w-0 wrap-break-word">Não deu para atualizar a lista: {tablesError}</span>
        </p>
      )}

      <div onScroll={handleTablesScroll} className="flex-1 overflow-y-auto p-1 space-y-0.5 font-mono text-2xs">
        {!showingTables ? (
          isLoadingObjects ? (
            <div className="p-4 text-center text-xs text-primary flex items-center justify-center gap-1.5">
              <RotateCw className="w-3 h-3 animate-spin" /> Carregando {typeLabel.toLowerCase()}...
            </div>
          ) : objectsError ? (
            <ListError error={objectsError} onRetry={onFetchObjects} />
          ) : objectsOfType.length === 0 ? (
            <div className="p-4 text-center text-2xs text-muted-foreground">
              {tableFilter ? 'Nada encontrado com esse filtro.' : `Nenhum item em ${typeLabel.toLowerCase()}.`}
            </div>
          ) : (
            objectsOfType.slice(0, 500).map((o) => (
              <div
                key={o.name}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setMenu({ name: o.name, type: o.type, x: e.clientX, y: e.clientY });
                }}
                className="w-full px-2 py-1.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted/50 flex items-center justify-between gap-2 group transition"
              >
                <button type="button" onClick={() => actions.describe(o.name, o.type)} title={`Abrir ${o.name}`} className="truncate flex-1 text-left cursor-pointer">
                  {o.name}
                </button>
                <span className="flex items-center gap-1 shrink-0">
                  {o.status === 'INVALID' && (
                    <button
                      type="button"
                      onClick={() => actions.openCode({ tab: 'invalid' })}
                      className="text-2xs px-1 rounded bg-danger/15 text-danger font-bold hover:bg-danger/25 cursor-pointer"
                      title="Não compila. Clique para ver o erro e recompilar"
                    >
                      INVÁLIDO
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      const box = e.currentTarget.getBoundingClientRect();
                      setMenu({ name: o.name, type: o.type, x: box.left, y: box.bottom + 4 });
                    }}
                    aria-label={`Ações de ${o.name}`}
                    aria-haspopup="menu"
                    className="p-0.5 rounded opacity-50 group-hover:opacity-100 focus:opacity-100 hover:text-primary hover:bg-card cursor-pointer"
                  >
                    <MoreHorizontal className="w-3.5 h-3.5" />
                  </button>
                </span>
              </div>
            ))
          )
        ) : tables.length === 0 ? (
          <div className="p-4 text-center text-xs text-muted-foreground">
            {isLoadingTables ? (
              <span className="flex items-center justify-center gap-1.5 text-primary">
                <RotateCw className="w-3 h-3 animate-spin" /> Carregando tabelas...
              </span>
            ) : tablesError ? (
              <ListError error={tablesError} onRetry={onFetchTables} />
            ) : (
              <div>
                <p className="text-2xs">Nenhuma tabela listada.</p>
                <button
                  onClick={onFetchTables}
                  className="mt-1.5 text-2xs text-primary font-bold hover:underline cursor-pointer"
                >
                  Buscar tabelas
                </button>
              </div>
            )}
          </div>
        ) : filteredTables.length === 0 ? (
          <div className="p-4 text-center font-sans text-2xs text-muted-foreground">
            <p>
              Nenhuma das {tables.length} tabelas tem &quot;{tableFilter}&quot; no nome.
            </p>
            <button type="button" onClick={() => setTableFilter('')} className="mt-1.5 text-primary font-semibold hover:underline cursor-pointer">
              Limpar filtro
            </button>
          </div>
        ) : (
          <DatabaseSidebarTableList
            tables={visibleTables}
            totalTables={tables.length}
            shortcuts={shortcuts}
            showShortcuts={!tableFilter}
            expandedTable={expandedTable}
            tableColumns={tableColumns}
            isLoadingColumns={isLoadingColumns}
            onToggleTableExpand={onToggleTableExpand}
            actions={actions}
            onOpenMenu={(name, x, y) => setMenu({ name, type: 'TABLE', x, y })}
          />
        )}
        {showingTables && hasMoreTables && (
          <button
            type="button"
            onClick={showMoreTables}
            className="w-full py-1.5 text-center text-2xs text-muted-foreground hover:text-primary cursor-pointer transition"
          >
            Mostrando {visibleTables.length} de {filteredTables.length} — carregar mais
          </button>
        )}
      </div>

      {menu && (
        <DbContextMenu
          key={`${menu.name}:${menu.x}:${menu.y}`}
          x={menu.x}
          y={menu.y}
          title={menu.name}
          entries={tableMenuEntries(menu.name, menu.type, actions, shortcuts)}
          onClose={() => setMenu(null)}
        />
      )}
    </div>
  );
};
