import React from 'react';
import { Search } from 'lucide-react';
import type { FilterOptions, LibraryFilters } from '../../../utils/testCompleteLibraryView';

const FIELD = 'h-9 rounded-[8px] border border-border bg-background text-sm text-foreground';

interface Props {
  filters: LibraryFilters;
  options: FilterOptions;
  onChange: (filters: LibraryFilters) => void;
}

export const LibraryFilterBar: React.FC<Props> = ({ filters, options, onChange }) => {
  const set = (change: Partial<LibraryFilters>) => onChange({ ...filters, ...change });
  const select = (label: string, value: string, all: string, items: { id: string; label: string }[], apply: (value: string) => void) => (
    <select aria-label={label} value={value} onChange={(e) => apply(e.target.value)} className={`${FIELD} px-2 max-w-72`}>
      <option value="">{all}</option>
      {items.map((item) => (
        <option key={item.id} value={item.id}>
          {item.label}
        </option>
      ))}
    </select>
  );
  const same = (values: string[]) => values.map((value) => ({ id: value, label: value }));

  return (
    <div className="flex flex-wrap items-center gap-2 mb-3">
      <label className="relative flex-1 min-w-64">
        <span className="sr-only">Buscar cenário</span>
        <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={filters.query}
          onChange={(e) => set({ query: e.target.value })}
          placeholder="Buscar por número, nome, tabela, planilha ou procedimento"
          className={`${FIELD} w-full pl-9 pr-3`}
        />
      </label>
      {select('Rotina', filters.routine, 'Todas as rotinas', same(options.routines), (routine) => set({ routine }))}
      {select('Projeto', filters.projectId, 'Todos os projetos', options.projects, (projectId) => set({ projectId }))}
      {select('Pasta do plano', filters.folder, 'Todas as pastas', same(options.folders), (folder) => set({ folder }))}
      <label className="flex items-center gap-1.5 text-xs text-foreground cursor-pointer">
        <input type="checkbox" checked={filters.changesData} onChange={(e) => set({ changesData: e.target.checked })} /> Só os que alteram o banco
      </label>
      <label className="flex items-center gap-1.5 text-xs text-foreground cursor-pointer">
        <input type="checkbox" checked={filters.enabledOnly} onChange={(e) => set({ enabledOnly: e.target.checked })} /> Só habilitados
      </label>
    </div>
  );
};
