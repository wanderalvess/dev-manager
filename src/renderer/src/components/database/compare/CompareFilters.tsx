import React, { useId } from 'react';
import { Plus, X } from 'lucide-react';
import type { DbCompareFilter, DbCompareOperator } from '../../../../../shared/databaseCompareTypes';
import type { TableColumnInfo } from '../../../../../shared/types';

const OPERATORS: Array<{ id: DbCompareOperator; label: string }> = [
  { id: '=', label: 'igual a' },
  { id: 'contains', label: 'contém' },
  { id: '>=', label: 'a partir de' },
  { id: '<=', label: 'até' }
];

const FIELD = 'rounded-md border border-input bg-background px-2 py-1 text-xs text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:border-primary';

interface CompareFiltersProps {
  columns: TableColumnInfo[];
  filters: DbCompareFilter[];
  onChange: (filters: DbCompareFilter[]) => void;
}

/** Condições iguais para os dois lados, para comparar só uma parte da tabela. */
export const CompareFilters: React.FC<CompareFiltersProps> = ({ columns, filters, onChange }) => {
  const listId = useId();
  const update = (index: number, patch: Partial<DbCompareFilter>) => onChange(filters.map((f, i) => (i === index ? { ...f, ...patch } : f)));

  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-foreground">
        Filtros <span className="font-normal text-muted-foreground">(valem para os dois lados)</span>
      </p>
      <datalist id={listId}>
        {columns.map((c) => (
          <option key={c.name} value={c.name} />
        ))}
      </datalist>
      {filters.map((f, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <input
            type="text"
            list={listId}
            value={f.column}
            onChange={(e) => {
              const typed = e.target.value;
              update(i, { column: columns.find((c) => c.name.toUpperCase() === typed.trim().toUpperCase())?.name ?? typed });
            }}
            placeholder="Coluna"
            aria-label={`Coluna do filtro ${i + 1}`}
            className={`${FIELD} min-w-0 flex-1 font-mono`}
          />
          <select value={f.operator} onChange={(e) => update(i, { operator: e.target.value as DbCompareOperator })} aria-label={`Condição do filtro ${i + 1}`} className={`${FIELD} cursor-pointer`}>
            {OPERATORS.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={f.value}
            onChange={(e) => update(i, { value: e.target.value })}
            placeholder="Valor"
            aria-label={`Valor do filtro ${i + 1}`}
            className={`${FIELD} min-w-0 flex-1 font-mono`}
          />
          <button
            type="button"
            onClick={() => onChange(filters.filter((_, at) => at !== i))}
            aria-label={`Remover filtro ${i + 1}`}
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...filters, { column: '', operator: '=', value: '' }])}
        className="flex items-center gap-1 rounded px-1.5 py-1 text-xs font-medium text-primary hover:bg-primary/10 cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" /> Adicionar filtro
      </button>
    </div>
  );
};
