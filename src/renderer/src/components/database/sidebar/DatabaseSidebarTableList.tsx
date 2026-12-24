import React, { useState } from 'react';
import type { TableColumnInfo } from '../../../../../shared/types';
import type { DatabaseTableActions } from '../../../hooks/database/useDatabaseTableActions';
import type { TableShortcutsState } from '../../../hooks/database/useTableShortcuts';
import { DatabaseSidebarTableItem } from './DatabaseSidebarTableItem';

interface DatabaseSidebarTableListProps {
  tables: string[];
  totalTables: number;
  shortcuts: TableShortcutsState;
  /** Com filtro digitado só interessa o resultado dele. */
  showShortcuts: boolean;
  expandedTable: string | null;
  tableColumns: Record<string, TableColumnInfo[]>;
  isLoadingColumns: Record<string, boolean>;
  onToggleTableExpand: (tbl: string, e: React.MouseEvent) => void;
  actions: DatabaseTableActions;
  onOpenMenu: (name: string, x: number, y: number) => void;
}

/** Tabelas da lateral: favoritas e recentes em cima, todas embaixo. */
export const DatabaseSidebarTableList: React.FC<DatabaseSidebarTableListProps> = ({
  tables, totalTables, shortcuts, showShortcuts, expandedTable, tableColumns, isLoadingColumns, onToggleTableExpand, actions, onOpenMenu
}) => {
  // A mesma tabela pode estar em dois grupos: as colunas abrem só naquele em que a pessoa clicou
  const [expandedGroup, setExpandedGroup] = useState('Todas');
  const hasShortcuts = showShortcuts && shortcuts.favorites.length + shortcuts.recents.length > 0;

  const groups = [
    ...(hasShortcuts ? [{ title: 'Favoritas', tables: shortcuts.favorites }, { title: 'Recentes', tables: shortcuts.recents }] : []),
    { title: 'Todas', tables }
  ].filter((g) => g.tables.length > 0);

  return (
    <>
      {groups.map((group) => (
        <section key={group.title} aria-label={hasShortcuts ? group.title : undefined}>
          {hasShortcuts && (
            <h3 className="px-2 pt-2 pb-1 font-sans text-2xs font-semibold text-muted-foreground">
              {group.title}
              {group.title === 'Todas' && ` (${totalTables})`}
            </h3>
          )}
          {group.tables.map((tbl) => {
            const isExpanded = expandedTable === tbl && (!hasShortcuts || expandedGroup === group.title);
            return (
              <DatabaseSidebarTableItem
                key={tbl}
                tbl={tbl}
                isExpanded={isExpanded}
                isFavorite={shortcuts.isFavorite(tbl)}
                onToggleFavorite={shortcuts.toggle}
                cols={tableColumns[tbl]}
                isLoadingCols={isLoadingColumns[tbl]}
                onToggleTableExpand={(name, e) => {
                  setExpandedGroup(group.title);
                  // Já aberta em outro grupo: só muda de lugar
                  if (expandedTable !== name || isExpanded) onToggleTableExpand(name, e);
                }}
                onTableClick={actions.viewData}
                onInsertColumnName={actions.insertText}
                onOpenMenu={onOpenMenu}
              />
            );
          })}
        </section>
      ))}
    </>
  );
};
