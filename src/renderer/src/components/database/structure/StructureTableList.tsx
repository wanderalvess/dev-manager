import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { DbStructureResult } from '../../../../../shared/databaseStructureTypes';
import { describeRow, filterStructureRows, structureRows, type StructureKind } from '../../../utils/structureView';

const KINDS: Array<{ id: StructureKind; label: string }> = [
  { id: 'different', label: 'Diferentes' },
  { id: 'onlySource', label: 'Só na origem' },
  { id: 'onlyTarget', label: 'Só no destino' }
];

/** Linhas desenhadas de uma vez: duas bases de versões distantes passam de mil tabelas diferentes. */
const PAGE = 300;

interface StructureTableListProps {
  result: DbStructureResult;
  opened: string | null;
  onOpen: (table: string) => void;
  marked: ReadonlySet<string>;
  onMark: (next: ReadonlySet<string>) => void;
}

/** Tabelas que mudam entre os dois bancos, com filtro por situação e por nome. */
export const StructureTableList: React.FC<StructureTableListProps> = ({ result, opened, onOpen, marked, onMark }) => {
  const [kinds, setKinds] = useState<ReadonlySet<StructureKind>>(new Set());
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const rows = useMemo(() => structureRows(result), [result]);
  const visible = useMemo(() => filterStructureRows(rows, kinds, search), [rows, kinds, search]);
  const markable = visible.filter((r) => r.kind !== 'onlyTarget');
  const isAllMarked = markable.length > 0 && markable.every((r) => marked.has(r.table));
  const counts: Record<StructureKind, number> = { different: result.different.length, onlySource: result.onlySource.length, onlyTarget: result.onlyTarget.length };

  const flip = <T,>(set: ReadonlySet<T>, value: T): ReadonlySet<T> => {
    const next = new Set(set);
    if (!next.delete(value)) next.add(value);
    return next;
  };
  const markAll = () => {
    const names = new Set(markable.map((r) => r.table));
    onMark(isAllMarked ? new Set([...marked].filter((t) => !names.has(t))) : new Set([...marked, ...names]));
  };

  return (
    <div className="flex min-h-0 flex-col gap-2">
      <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Filtrar pela situação">
        {KINDS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={kinds.has(id)}
            onClick={() => setKinds(flip(kinds, id))}
            className={`rounded-md border px-1.5 py-1.5 text-left cursor-pointer ${kinds.has(id) ? 'border-primary bg-primary/10' : 'border-border bg-background hover:bg-muted'}`}
          >
            <span className="block truncate text-2xs text-muted-foreground">{label}</span>
            <span className="block text-base font-semibold leading-tight text-foreground">{counts[id].toLocaleString('pt-BR')}</span>
          </button>
        ))}
      </div>

      <div className="relative">
        <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Procurar tabela..."
          aria-label="Procurar tabela"
          className="w-full rounded-md border border-input bg-background pl-8 pr-2 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:border-primary"
        />
      </div>

      <label className="flex items-center gap-2 px-2.5 text-xs text-muted-foreground cursor-pointer">
        <input type="checkbox" checked={isAllMarked} disabled={markable.length === 0} onChange={markAll} className="accent-primary cursor-pointer" />
        Marcar todas da lista ({markable.length.toLocaleString('pt-BR')})
      </label>

      <ul className="min-h-0 flex-1 overflow-y-auto rounded-md border border-border" data-testid="structure-list">
        {visible.slice(0, limit).map((row) => (
          <li key={row.table} className={`flex items-start gap-2 border-b border-border px-2.5 py-1.5 last:border-b-0 ${opened === row.table ? 'bg-primary/10' : 'hover:bg-muted/50'}`}>
            <input
              type="checkbox"
              checked={marked.has(row.table)}
              disabled={row.kind === 'onlyTarget'}
              onChange={() => onMark(flip(marked, row.table))}
              aria-label={`Marcar ${row.table}`}
              title={row.kind === 'onlyTarget' ? 'Só o destino tem: não há o que levar para ele' : undefined}
              className="mt-0.5 accent-primary cursor-pointer disabled:cursor-default"
            />
            <button type="button" aria-current={opened === row.table} onClick={() => onOpen(row.table)} className="min-w-0 flex-1 text-left cursor-pointer">
              <span className="block break-all font-mono text-xs text-foreground">{row.table}</span>
              <span className="block text-2xs text-muted-foreground">{describeRow(row)}</span>
            </button>
          </li>
        ))}
        {visible.length > limit && (
          <li className="p-2 text-center">
            <button type="button" onClick={() => setLimit(limit + PAGE)} className="text-xs font-medium text-primary hover:underline cursor-pointer">
              Mostrar mais ({(visible.length - limit).toLocaleString('pt-BR')} restantes)
            </button>
          </li>
        )}
        {visible.length === 0 && <li className="p-4 text-center text-xs text-muted-foreground">Nada com esse filtro.</li>}
      </ul>
    </div>
  );
};
