import React from 'react';
import { ChevronRight, ChevronDown, MoreHorizontal, Star } from 'lucide-react';
import { TableColumnInfo } from '../../../../../shared/types';
import { DatabaseSidebarColumnList } from './DatabaseSidebarColumnList';

interface DatabaseSidebarTableItemProps {
  tbl: string;
  isExpanded: boolean;
  isFavorite: boolean;
  onToggleFavorite: (tbl: string) => void;
  cols: TableColumnInfo[] | undefined;
  isLoadingCols: boolean | undefined;
  onToggleTableExpand: (tbl: string, e: React.MouseEvent) => void;
  onTableClick: (tbl: string) => void;
  onInsertColumnName: (colName: string) => void;
  onOpenMenu: (tbl: string, x: number, y: number) => void;
}

export const DatabaseSidebarTableItem: React.FC<DatabaseSidebarTableItemProps> = ({
  tbl,
  isExpanded,
  isFavorite,
  onToggleFavorite,
  cols,
  isLoadingCols,
  onToggleTableExpand,
  onTableClick,
  onInsertColumnName,
  onOpenMenu
}) => (
  <div className="rounded-lg border border-transparent hover:border-border/40 transition overflow-hidden">
    <div
      onContextMenu={(e) => {
        e.preventDefault();
        onOpenMenu(tbl, e.clientX, e.clientY);
      }}
      className={`w-full text-left px-2 py-1.5 rounded text-muted-foreground hover:text-foreground flex items-center justify-between group transition ${
        isExpanded ? 'bg-muted/70 text-foreground font-bold' : 'hover:bg-muted/50'
      }`}
    >
      <div className="flex items-center space-x-1 min-w-0 flex-1">
        <button
          type="button"
          onClick={(e) => onToggleTableExpand(tbl, e)}
          title={isExpanded ? 'Recolher colunas' : 'Inspecionar colunas'} aria-label={isExpanded ? 'Recolher colunas' : 'Inspecionar colunas'}
          className="p-0.5 rounded hover:bg-card text-muted-foreground hover:text-primary transition shrink-0 cursor-pointer"
        >
          {isExpanded ? (
            <ChevronDown className="w-3.5 h-3.5 text-primary" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 group-hover:text-primary" />
          )}
        </button>
        <button type="button" onClick={() => onTableClick(tbl)} title={`Ver os dados de ${tbl}`} className="truncate flex-1 text-left cursor-pointer">
          {tbl}
        </button>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => onToggleFavorite(tbl)}
          title={isFavorite ? 'Tirar das favoritas' : 'Fixar nas favoritas'}
          aria-label={isFavorite ? `Tirar ${tbl} das favoritas` : `Fixar ${tbl} nas favoritas`}
          aria-pressed={isFavorite}
          className={`p-0.5 rounded hover:text-primary hover:bg-card transition cursor-pointer ${isFavorite ? 'text-warning' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'}`}
        >
          <Star className={`w-3.5 h-3.5 ${isFavorite ? 'fill-current' : ''}`} />
        </button>
        <button
          type="button"
          onClick={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            onOpenMenu(tbl, box.left, box.bottom + 4);
          }}
          title="Inserir, gerar SQL, copiar DDL e mais (ou botão direito)"
          aria-label={`Ações de ${tbl}`}
          aria-haspopup="menu"
          className="p-0.5 rounded text-muted-foreground opacity-50 group-hover:opacity-100 focus:opacity-100 hover:text-primary hover:bg-card transition cursor-pointer"
        >
          <MoreHorizontal className="w-3.5 h-3.5" />
        </button>
        {cols && (
          <span className="text-2xs px-1 py-0.2 rounded bg-muted/60 text-muted-foreground font-mono">
            {cols.length}
          </span>
        )}
      </div>
    </div>

    {/* Lista de colunas expandida */}
    {isExpanded && (
      <DatabaseSidebarColumnList
        cols={cols}
        isLoadingCols={isLoadingCols}
        onInsertColumnName={onInsertColumnName}
      />
    )}
  </div>
);
