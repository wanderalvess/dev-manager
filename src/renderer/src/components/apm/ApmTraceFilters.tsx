import React from 'react';
import { Search, X } from 'lucide-react';
import type { FilterPreset, LatencyBracket, LatencySpectrumData, TraceSortOrder } from '../../utils/apmUiUtils';
import { ApmLatencySpectrum } from './ApmLatencySpectrum';

export interface ApmTraceFiltersProps {
  searchInputRef: React.RefObject<HTMLInputElement>;
  searchText: string;
  setSearchText: (value: string) => void;
  activePreset: FilterPreset;
  setActivePreset: React.Dispatch<React.SetStateAction<FilterPreset>>;
  latencyBracket: LatencyBracket;
  setLatencyBracket: React.Dispatch<React.SetStateAction<LatencyBracket>>;
  sortOrder: TraceSortOrder;
  setSortOrder: (order: TraceSortOrder) => void;
  resultCount: number;
  totalCount: number;
  droppedSpans: number;
  latencySpectrum: LatencySpectrumData;
}

const PRESETS: { value: FilterPreset; label: string }[] = [
  { value: 'ERRORS', label: 'Erros' },
  { value: 'DB', label: 'Com SQL' }
];

const Key: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <kbd className="px-1 rounded bg-muted border border-border font-mono">{children}</kbd>
);

export const ApmTraceFilters: React.FC<ApmTraceFiltersProps> = ({
  searchInputRef,
  searchText,
  setSearchText,
  activePreset,
  setActivePreset,
  latencyBracket,
  setLatencyBracket,
  sortOrder,
  setSortOrder,
  resultCount,
  totalCount,
  droppedSpans,
  latencySpectrum
}) => (
  <div className="flex flex-wrap items-center gap-x-3 gap-y-2 shrink-0 text-xs">
    <div className="relative flex-1 min-w-56 max-w-sm">
      <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      <input
        ref={searchInputRef}
        type="text"
        aria-label="Buscar traces"
        value={searchText}
        onChange={(event) => setSearchText(event.target.value)}
        placeholder="Rota, trace ou serviço"
        className="w-full h-8 pl-8 pr-7 bg-background border border-input rounded-lg text-xs text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring"
      />
      {searchText && (
        <button
          type="button"
          aria-label="Limpar a busca"
          onClick={() => setSearchText('')}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
        >
          <X className="w-3 h-3" />
        </button>
      )}
    </div>
    <div className="flex items-center gap-1">
      {PRESETS.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          aria-pressed={activePreset === value}
          onClick={() => setActivePreset((previous) => (previous === value ? 'ALL' : value))}
          className={`h-7 px-2 rounded-lg border transition-colors cursor-pointer ${
            activePreset === value
              ? 'bg-primary/15 border-primary/40 text-primary font-semibold'
              : 'bg-card border-border text-muted-foreground hover:text-foreground'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
    <ApmLatencySpectrum
      spectrum={latencySpectrum}
      selected={latencyBracket}
      onToggle={(bracket) => setLatencyBracket((previous) => (previous === bracket ? 'ALL' : bracket))}
    />
    <select
      aria-label="Ordem"
      value={sortOrder}
      onChange={(event) => setSortOrder(event.target.value as TraceSortOrder)}
      className="h-7 px-2 bg-card border border-border rounded-lg text-xs text-foreground cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
    >
      <option value="time">Mais recentes primeiro</option>
      <option value="duration">Mais lentos primeiro</option>
    </select>
    <div className="ml-auto flex items-center gap-3 text-2xs text-muted-foreground">
      <span className="hidden 2xl:flex items-center gap-1">
        <Key>↑</Key>
        <Key>↓</Key> navegar <Key>/</Key> buscar
      </span>
      <span className="tabular-nums whitespace-nowrap">
        <strong className="text-foreground">{resultCount}</strong> de {totalCount} traces
      </span>
      {droppedSpans > 0 && (
        <span className="text-warning whitespace-nowrap" title="Traces com spans demais perdem os que passam do limite">
          {droppedSpans} spans descartados
        </span>
      )}
    </div>
  </div>
);
