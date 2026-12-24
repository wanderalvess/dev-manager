import React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Download, ListPlus, Pencil, Search, Trash2 } from 'lucide-react';
import type { QualityValidationItem, ValidationItemStatus } from '../../../utils/qualityPageUtils';
import { IconButton } from '../../ui/IconButton';
import { EmptyState, UI_BUTTON_CLASS } from '../../ui/LoadState';
import {
  STATUS_LABELS,
  getCategoryLabel,
  getStatusSelectClass,
  isExampleValidationItem,
  type QualitySortDir,
  type QualitySortKey
} from '../../../utils/qualityPageView';

interface QualityMatrixPanelProps {
  filteredItems: QualityValidationItem[];
  totalCount: number;
  searchTerm: string;
  onSearchTermChange: (value: string) => void;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  categoryFilter: string;
  onCategoryFilterChange: (value: string) => void;
  onRestoreExamples: () => void;
  onStatusChange: (id: string, status: ValidationItemStatus) => void;
  onDeleteItem: (id: string) => void;
  onEditItem: (item: QualityValidationItem) => void;
  onExportCsv: () => void;
  sortKey: QualitySortKey | null;
  sortDir: QualitySortDir;
  onSort: (key: QualitySortKey) => void;
}

const STATUS_ORDER: ValidationItemStatus[] = ['pending', 'in_progress', 'passed', 'failed', 'blocked'];

const StatusOptions: React.FC = () => (
  <>
    {STATUS_ORDER.map((status) => (
      <option key={status} value={status}>
        {STATUS_LABELS[status]}
      </option>
    ))}
  </>
);

const SortableTh: React.FC<{
  label: string;
  sortKey: QualitySortKey;
  active: QualitySortKey | null;
  dir: QualitySortDir;
  onSort: (key: QualitySortKey) => void;
}> = ({ label, sortKey, active, dir, onSort }) => {
  const isActive = active === sortKey;
  const Icon = !isActive ? ArrowUpDown : dir === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th className="px-4 py-3" aria-sort={isActive ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className="inline-flex items-center gap-1 font-medium hover:text-foreground cursor-pointer"
      >
        {label}
        <Icon className={`w-3 h-3 ${isActive ? 'text-primary' : 'opacity-50'}`} />
      </button>
    </th>
  );
};

export const QualityMatrixPanel: React.FC<QualityMatrixPanelProps> = ({
  filteredItems,
  totalCount,
  searchTerm,
  onSearchTermChange,
  statusFilter,
  onStatusFilterChange,
  categoryFilter,
  onCategoryFilterChange,
  onRestoreExamples,
  onStatusChange,
  onDeleteItem,
  onEditItem,
  onExportCsv,
  sortKey,
  sortDir,
  onSort
}) => {
  const isFiltered = statusFilter !== 'all' || categoryFilter !== 'all' || searchTerm.trim() !== '';
  const exampleCount = filteredItems.filter(isExampleValidationItem).length;
  const clearFilters = () => {
    onSearchTermChange('');
    onStatusFilterChange('all');
    onCategoryFilterChange('all');
  };

  return (
  <div className="space-y-4">
    {/* Barra de Filtro e Busca */}
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-card p-3 rounded-[14px] border border-border shadow-xs">
      <div className="relative flex-1 w-full">
        <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => onSearchTermChange(e.target.value)}
          aria-label="Buscar cenários"
          placeholder="Buscar por cenário, rotina, alvo ou anotações..."
          className="w-full pl-9 pr-3 h-9 text-sm bg-card border border-input rounded-[10px] text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring"
        />
      </div>

      <div className="flex items-center space-x-2 w-full sm:w-auto">
        <select
          value={statusFilter}
          aria-label="Filtrar por status"
          onChange={(e) => onStatusFilterChange(e.target.value)}
          className="px-2.5 h-9 rounded-[10px] text-sm bg-card border border-input text-foreground cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-ring"
        >
          <option value="all">Todos os status</option>
          <StatusOptions />
        </select>

        <select
          value={categoryFilter}
          aria-label="Filtrar por categoria"
          onChange={(e) => onCategoryFilterChange(e.target.value)}
          className="px-2.5 h-9 rounded-[10px] text-sm bg-card border border-input text-foreground cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-ring"
        >
          <option value="all">Todas Categorias</option>
          <option value="routine">Rotinas Delphi</option>
          <option value="service">Serviços / Karaf</option>
          <option value="api">APIs REST</option>
          <option value="e2e">Fluxos E2E</option>
        </select>

        <IconButton label="Baixar os cenários exibidos em CSV" icon={<Download className="w-4 h-4" />} onClick={onExportCsv} />
      </div>
    </div>

    <div className="flex items-center justify-between text-xs text-muted-foreground px-1" aria-live="polite">
      <span>
        Exibindo <strong className="text-foreground">{filteredItems.length}</strong> de {totalCount} cenários
        {exampleCount > 0 && (
          <>
            {' · '}
            {exampleCount === 1 ? '1 é exemplo: edite ou remova.' : `${exampleCount} são exemplos: edite ou remova.`}
          </>
        )}
      </span>
      {isFiltered && (
        <button type="button" onClick={clearFilters} className="text-primary hover:underline cursor-pointer">
          Limpar filtros
        </button>
      )}
    </div>

    {/* Lista / Tabela da Matriz */}
    <div className="bg-card rounded-xl border border-border overflow-hidden shadow-2xs">
      <div className="overflow-x-auto">
        <table className="w-full min-w-4xl text-left text-xs">
          <thead className="bg-muted/50 border-b border-border text-muted-foreground text-xs font-semibold">
            <tr>
              <SortableTh label="Status" sortKey="status" active={sortKey} dir={sortDir} onSort={onSort} />
              <SortableTh label="Cenário / Teste" sortKey="title" active={sortKey} dir={sortDir} onSort={onSort} />
              <SortableTh label="Alvo / Componente" sortKey="targetName" active={sortKey} dir={sortDir} onSort={onSort} />
              <SortableTh label="Categoria" sortKey="category" active={sortKey} dir={sortDir} onSort={onSort} />
              <th className="px-4 py-3">Notas &amp; Critérios</th>
              <SortableTh label="Atualizado" sortKey="updatedAt" active={sortKey} dir={sortDir} onSort={onSort} />
              <th className="px-4 py-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {filteredItems.length === 0 ? (
              <tr>
                <td colSpan={7}>
                  {totalCount === 0 ? (
                    <EmptyState
                      title="Nenhum cenário cadastrado"
                      description="Cadastre o primeiro em Novo cenário, no alto da tela, ou comece pelos exemplos."
                      action={
                        <button type="button" onClick={onRestoreExamples} className={UI_BUTTON_CLASS}>
                          <ListPlus className="w-4 h-4" />
                          Restaurar exemplos
                        </button>
                      }
                    />
                  ) : (
                    <EmptyState title="Nenhum cenário com estes filtros" />
                  )}
                </td>
              </tr>
            ) : (
              filteredItems.map((item) => (
                <tr key={item.id} className="hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <select
                      value={item.status}
                      aria-label={`Status de ${item.title}`}
                      onChange={(e) => onStatusChange(item.id, e.target.value as ValidationItemStatus)}
                      className={`px-2 py-1 rounded text-2xs font-bold border cursor-pointer focus:outline-hidden ${getStatusSelectClass(item.status)}`}
                    >
                      <StatusOptions />
                    </select>
                  </td>

                  <td className="px-4 py-3 font-semibold text-foreground min-w-56">
                    {item.title}
                    {isExampleValidationItem(item) && (
                      <span
                        className="ml-2 px-1.5 py-0.5 rounded text-2xs font-medium bg-muted text-muted-foreground align-middle"
                        title="Cenário de exemplo que vem com o Hub Manager"
                      >
                        Exemplo
                      </span>
                    )}
                  </td>

                  <td className="px-4 py-3 font-mono text-2xs text-muted-foreground">
                    {item.targetName}
                  </td>

                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded text-2xs font-medium bg-muted text-muted-foreground border border-border whitespace-nowrap">
                      {getCategoryLabel(item.category)}
                    </span>
                  </td>

                  <td className="px-4 py-3 text-muted-foreground max-w-56 truncate" title={item.notes}>
                    {item.notes || '—'}
                  </td>

                  <td className="px-4 py-3 whitespace-nowrap text-muted-foreground font-mono text-2xs">
                    {item.updatedAt ? new Date(item.updatedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—'}
                  </td>

                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onEditItem(item)}
                      className="p-1 hover:text-primary text-muted-foreground transition cursor-pointer"
                      title="Editar cenário"
                      aria-label={`Editar cenário ${item.title}`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteItem(item.id)}
                      className="p-1 hover:text-danger text-muted-foreground transition cursor-pointer"
                      title="Remover cenário"
                      aria-label={`Remover cenário ${item.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  </div>
  );
};
