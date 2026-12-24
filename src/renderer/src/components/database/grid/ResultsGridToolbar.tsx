import React from 'react';
import { Search, X, Filter, FilterX, Plus, Pencil, SquarePen, CopyPlus } from 'lucide-react';

interface ResultsGridToolbarProps {
  searchTerm: string;
  setSearchTerm: (s: string) => void;
  isEditable: boolean;
  editableTableName: string | null;
  isAddingRow: boolean;
  isMutatingRow: boolean;
  onStartAddingRow: () => void;
  isVirtual: boolean;
  hasActiveFilters: boolean;
  onClearAllFilters: () => void;
  visibleRowCount: number;
  totalRowCount: number;
  pendingCount?: number;
  onApplyPending?: () => void;
  onDiscardPending?: () => void;
  onInsertRecord?: () => void;
  /** Presentes só com uma linha selecionada. */
  onEditRecord?: () => void;
  onDuplicateRecord?: () => void;
}

const ACTION =
  'inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-2xs font-semibold bg-primary/10 text-primary hover:bg-primary/25 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

/** Barra de Filtro Rápido Superior (estilo DBeaver) */
export const ResultsGridToolbar: React.FC<ResultsGridToolbarProps> = ({
  searchTerm,
  setSearchTerm,
  isEditable,
  editableTableName,
  isAddingRow,
  isMutatingRow,
  onStartAddingRow,
  isVirtual,
  hasActiveFilters,
  onClearAllFilters,
  visibleRowCount,
  totalRowCount,
  pendingCount = 0,
  onApplyPending,
  onDiscardPending,
  onInsertRecord,
  onEditRecord,
  onDuplicateRecord
}) => (
  <div className="px-3 py-2 bg-muted/40 border-b border-border/70 flex items-center justify-between gap-3 shrink-0 flex-wrap">
    <div className="relative flex-1 min-w-[240px] max-w-xl">
      <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
      <input
        type="text"
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
        placeholder="Filtrar resultados... (digite qualquer termo para buscar em todas as colunas)"
        className="w-full pl-8 pr-7 py-1 text-xs bg-background border border-border rounded-md text-foreground placeholder:text-muted-foreground/60 focus:outline-hidden focus:ring-1 focus:ring-primary font-sans"
      />
      {searchTerm && (
        <button
          type="button"
          onClick={() => setSearchTerm('')}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
          title="Limpar busca" aria-label="Limpar busca"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>

    <div className="flex items-center space-x-2 text-xs">
      {pendingCount > 0 && (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-warning/10" role="status">
          <span className="text-2xs font-bold text-warning">
            {pendingCount} {pendingCount === 1 ? 'alteração pendente' : 'alterações pendentes'}
          </span>
          <button
            type="button"
            onClick={onApplyPending}
            disabled={isMutatingRow}
            className="px-2 py-0.5 rounded bg-success hover:bg-success/90 text-background text-2xs font-bold cursor-pointer disabled:opacity-50"
            title="Gravar as alterações no banco (na transação do editor)"
          >
            Aplicar
          </button>
          <button
            type="button"
            onClick={onDiscardPending}
            disabled={isMutatingRow}
            className="px-2 py-0.5 rounded bg-card hover:bg-muted border border-border text-foreground text-2xs font-semibold cursor-pointer disabled:opacity-50"
            title="Descartar as alterações pendentes"
          >
            Descartar
          </button>
        </span>
      )}
      {isEditable ? (
        <>
          <span
            className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-2xs font-mono font-bold bg-success/10 text-success"
            title={`Editável: duplo-clique numa célula para editar, botão direito para marcar a linha para exclusão. As alterações só vão ao banco em Aplicar. Tabela: ${editableTableName}`}
          >
            <Pencil className="w-3 h-3" />
            <span>Editável</span>
          </span>
          <button
            type="button"
            onClick={onStartAddingRow}
            disabled={isAddingRow || isMutatingRow}
            className={ACTION}
            title="Inserir uma nova linha direto na grade"
          >
            <Plus className="w-3 h-3" />
            <span>Nova linha</span>
          </button>
          {onInsertRecord && (
            <button type="button" onClick={onInsertRecord} className={ACTION} title="Inserir por formulário, com as colunas obrigatórias e o INSERT à vista">
              <SquarePen className="w-3 h-3" />
              <span>Inserir em formulário</span>
            </button>
          )}
          {onEditRecord && (
            <button type="button" onClick={onEditRecord} className={ACTION} title="Abrir a linha selecionada em formulário">
              <Pencil className="w-3 h-3" />
              <span>Editar linha</span>
            </button>
          )}
          {onDuplicateRecord && (
            <button type="button" onClick={onDuplicateRecord} className={ACTION} title="Inserir um registro novo a partir da linha selecionada">
              <CopyPlus className="w-3 h-3" />
              <span>Duplicar</span>
            </button>
          )}
        </>
      ) : (
        <span
          className="hidden sm:inline text-2xs text-muted-foreground/70"
          title="Edição inline só fica disponível para um SELECT * simples de uma única tabela (ex: clique numa tabela na barra lateral)."
        >
          Somente leitura
        </span>
      )}
      {isVirtual && (
        <span className="px-2 py-0.5 rounded text-2xs font-mono font-bold bg-success/10 text-success" title="Virtual scrolling ativo para rolagem a 60 FPS">
          Virtual 60 FPS
        </span>
      )}
      {hasActiveFilters ? (
        <>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-2xs font-semibold bg-warning/10 text-warning">
            <Filter className="w-3 h-3 text-warning" />
            <span>
              {visibleRowCount} de {totalRowCount} linha(s)
            </span>
          </span>
          <button
            type="button"
            onClick={onClearAllFilters}
            className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded text-2xs font-semibold bg-danger/10 text-danger hover:bg-danger/20 transition cursor-pointer"
            title="Remover todos os filtros e ordenações da tabela"
          >
            <FilterX className="w-3 h-3" />
            <span>Limpar filtros</span>
          </button>
        </>
      ) : (
        <span className="text-muted-foreground text-2xs font-mono">
          {visibleRowCount} linha(s)
        </span>
      )}
    </div>
  </div>
);
