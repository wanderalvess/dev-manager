import React, { useState } from 'react';
import type { TableColumnInfo } from '../../../../../shared/types';

interface CompareKeyPickerProps {
  columns: TableColumnInfo[];
  selected: string[];
  onChange: (names: string[]) => void;
}

/** Colunas que identificam a linha, quando a tabela não tem chave primária ou a pessoa quer casar por outra coisa. */
export const CompareKeyPicker: React.FC<CompareKeyPickerProps> = ({ columns, selected, onChange }) => {
  const [search, setSearch] = useState('');
  const term = search.trim().toUpperCase();
  const visible = columns.filter((c) => c.name.toUpperCase().includes(term));
  const toggle = (name: string) =>
    onChange(selected.includes(name) ? selected.filter((c) => c !== name) : columns.map((c) => c.name).filter((c) => c === name || selected.includes(c)));

  return (
    <fieldset className="rounded-md border border-border p-2">
      <legend className="px-1 text-xs font-medium text-foreground">Colunas que identificam cada linha</legend>
      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Filtrar colunas..."
        aria-label="Filtrar colunas"
        className="mb-1.5 w-full rounded-md border border-input bg-background px-2 py-1 text-xs text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:border-primary"
      />
      <ul className="grid max-h-28 gap-x-3 overflow-y-auto sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((c) => (
          <li key={c.name}>
            <label className="flex cursor-pointer items-center gap-1.5 py-0.5 text-xs text-foreground">
              <input type="checkbox" checked={selected.includes(c.name)} onChange={() => toggle(c.name)} className="accent-primary" />
              <span className="truncate font-mono">{c.name}</span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
};
