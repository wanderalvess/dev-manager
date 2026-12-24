import React from 'react';
import { Search, X, ArrowDownUp, LayoutList, Rows3, Layers } from 'lucide-react';
import type { ContainerListViewState } from '../../hooks/containers/useContainerListView';
import {
  OTHER_ENV,
  isCriteriaActive,
  type ContainerKindFilter,
  type ContainerSortKey,
  type ContainerStatusFilter
} from '../../utils/containerListFilters';

const STATUS_CHIPS: { value: ContainerStatusFilter; label: string; dot: string }[] = [
  { value: 'all', label: 'Todos', dot: '' },
  { value: 'running', label: 'Rodando', dot: 'bg-success' },
  { value: 'stopped', label: 'Parados', dot: 'bg-muted-foreground' },
  { value: 'problem', label: 'Com problema', dot: 'bg-danger' }
];
const KIND_CHIPS: { value: ContainerKindFilter; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'oracle', label: 'Oracle' },
  { value: 'wta', label: 'WTA' },
  { value: 'wsh', label: 'WSH' },
  { value: 'other', label: 'Outros' }
];
const SORT_OPTIONS: { value: ContainerSortKey; label: string }[] = [
  { value: 'env', label: 'Ambiente' },
  { value: 'name', label: 'Nome' },
  { value: 'state', label: 'Estado' },
  { value: 'cpu', label: 'CPU' },
  { value: 'memory', label: 'Memória' },
  { value: 'recent', label: 'Mais recente' }
];

const Chip: React.FC<{ active: boolean; onClick: () => void; children: React.ReactNode; title?: string }> = ({
  active,
  onClick,
  children,
  title
}) => (
  <button
    type="button"
    onClick={onClick}
    title={title}
    aria-pressed={active}
    className={`h-7 px-2.5 inline-flex items-center gap-1.5 rounded-full border text-xs font-medium transition cursor-pointer ${
      active
        ? 'bg-primary/10 text-primary border-primary/40'
        : 'bg-card text-muted-foreground border-border hover:text-foreground hover:bg-muted'
    }`}
  >
    {children}
  </button>
);

const Count: React.FC<{ n: number }> = ({ n }) => <span className="tabular-nums opacity-70">{n}</span>;

interface ContainersFilterBarProps {
  view: ContainerListViewState;
  shownCount: number;
  /** Sem a primeira leitura não há o que contar: os números ficam escondidos em vez de mostrar 0. */
  hasLoaded: boolean;
}

/** Barra fixa no topo da área rolável: texto, estado, tipo, ambiente e ordenação. */
export const ContainersFilterBar: React.FC<ContainersFilterBarProps> = ({ view, shownCount, hasLoaded }) => {
  const { criteria, update, clear, sort, setSort, counts, searchRef, layout, setLayout, grouped, setGrouped } = view;
  const active = isCriteriaActive(criteria);

  return (
    <div data-tour="container-filters" className="px-3 py-2.5 bg-background/95 backdrop-blur border border-border rounded-xl flex flex-col gap-2">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
          <input
            ref={searchRef}
            type="text"
            value={criteria.text}
            onChange={(e) => update({ text: e.target.value })}
            placeholder="Filtrar por nome, imagem, id ou porta  ( / )"
            aria-label="Filtrar containers"
            className="h-9 w-full bg-card border border-input rounded-[10px] pl-9 pr-8 text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring transition"
          />
          {criteria.text && (
            <button
              type="button"
              onClick={() => update({ text: '' })}
              title="Limpar texto (Esc)"
              aria-label="Limpar texto"
              className="absolute right-2 top-2 p-0.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
          Ambiente
          <select
            value={criteria.env}
            onChange={(e) => update({ env: e.target.value })}
            className="h-9 bg-card border border-input rounded-[10px] px-2 text-sm text-foreground cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-ring"
          >
            <option value="">{hasLoaded ? `Todos (${counts.status.all})` : 'Todos'}</option>
            {counts.envs.map((e) => (
              <option key={e.name} value={e.name}>
                {e.name} ({e.count})
              </option>
            ))}
            {counts.otherEnvCount > 0 && <option value={OTHER_ENV}>Outros ({counts.otherEnvCount})</option>}
          </select>
        </label>

        <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <ArrowDownUp className="w-3.5 h-3.5" aria-hidden />
          Ordenar por
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as ContainerSortKey)}
            className="h-9 bg-card border border-input rounded-[10px] px-2 text-sm text-foreground cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-ring"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>

        <div data-tour="container-view" className="flex items-center rounded-[10px] border border-input overflow-hidden" role="group" aria-label="Visão">
          <button
            type="button"
            onClick={() => setLayout('cards')}
            aria-pressed={layout === 'cards'}
            title="Cartões"
            aria-label="Ver em cartões"
            className={`h-9 px-2.5 cursor-pointer ${layout === 'cards' ? 'bg-primary/10 text-primary' : 'bg-card text-muted-foreground hover:text-foreground'}`}
          >
            <LayoutList className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setLayout('compact')}
            aria-pressed={layout === 'compact'}
            title="Tabela compacta"
            aria-label="Ver em tabela compacta"
            className={`h-9 px-2.5 border-l border-input cursor-pointer ${layout === 'compact' ? 'bg-primary/10 text-primary' : 'bg-card text-muted-foreground hover:text-foreground'}`}
          >
            <Rows3 className="w-4 h-4" />
          </button>
        </div>
        <button
          type="button"
          onClick={() => setGrouped(!grouped)}
          aria-pressed={grouped}
          title="Agrupar por ambiente"
          className={`h-9 px-2.5 flex items-center gap-1.5 rounded-[10px] border text-xs font-medium cursor-pointer ${
            grouped ? 'bg-primary/10 text-primary border-primary/40' : 'bg-card text-muted-foreground border-input hover:text-foreground'
          }`}
        >
          <Layers className="w-4 h-4" />
          Por ambiente
        </button>

        <span className="ml-auto text-xs text-muted-foreground">
          {active ? (
            <>
              {hasLoaded && (
                <>
                  <strong className="text-foreground">{shownCount}</strong> de {counts.status.all}
                </>
              )}
              <button type="button" onClick={clear} className="ml-2 text-primary hover:underline cursor-pointer">
                Limpar filtros
              </button>
            </>
          ) : (
            hasLoaded && (
              <>
                <strong className="text-foreground">{counts.status.all}</strong>{' '}
                {counts.status.all === 1 ? 'container' : 'containers'}
              </>
            )
          )}
        </span>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-xs text-muted-foreground mr-0.5">Estado</span>
        {STATUS_CHIPS.map((s) => (
          <Chip
            key={s.value}
            active={criteria.status === s.value}
            onClick={() => update({ status: s.value })}
            title={s.value === 'problem' ? 'Reiniciando, morto ou parado com código de saída diferente de 0' : undefined}
          >
            {s.dot && <span className={`w-2 h-2 rounded-full ${s.dot}`} />}
            {s.label} {hasLoaded && <Count n={counts.status[s.value]} />}
          </Chip>
        ))}
        <span className="mx-1.5 h-5 w-px bg-border" aria-hidden />
        <span className="text-xs text-muted-foreground mr-0.5">Tipo</span>
        {KIND_CHIPS.map((k) => (
          <Chip key={k.value} active={criteria.kind === k.value} onClick={() => update({ kind: k.value })}>
            {k.label} {hasLoaded && <Count n={counts.kind[k.value]} />}
          </Chip>
        ))}
      </div>
    </div>
  );
};
