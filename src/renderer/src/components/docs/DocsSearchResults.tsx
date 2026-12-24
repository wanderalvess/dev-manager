import React from 'react';
import { Search } from 'lucide-react';
import type { DocSearchResult } from '../../../../shared/types';
import { EmptyState, LoadState } from '../ui/LoadState';
import { DocsResultCard } from './DocsResultCard';

interface DocsSearchResultsProps {
  /** Texto que foi buscado (o campo pode já ter outro). */
  query: string;
  results: DocSearchResult[];
  isSearching: boolean;
  error: string | null;
  onRetry: () => void;
  onClearSearch: () => void;
  onOpenPreview: (filePath: string, title: string) => void;
  onOpenInEditor: (filePath: string) => void;
  onOpenInFolder: (filePath: string) => void;
}

export const DocsSearchResults: React.FC<DocsSearchResultsProps> = ({
  query,
  results,
  isSearching,
  error,
  onRetry,
  onClearSearch,
  onOpenPreview,
  onOpenInEditor,
  onOpenInFolder
}) => (
  <div className="space-y-3" data-tour="search-results-list">
    <div className="flex items-center justify-between gap-3 pb-1 px-1">
      <span className="text-xs font-bold text-foreground flex items-center gap-1.5 min-w-0">
        <Search className="w-3.5 h-3.5 text-primary shrink-0" />
        <span className="truncate">Resultados para “{query}”{!isSearching && !error && ` (${results.length})`}</span>
      </span>
      <button type="button" onClick={onClearSearch} className="text-2xs text-primary hover:underline font-semibold cursor-pointer shrink-0">
        Ver todos os documentos
      </button>
    </div>

    <LoadState
      loading={isSearching}
      loadingLabel="Buscando…"
      error={error}
      errorTitle="Não foi possível buscar"
      onRetry={onRetry}
      isEmpty={results.length === 0}
      empty={<EmptyState icon={Search} title="Nada encontrado" description="Tente outras palavras ou outra fonte." />}
    >
      {results.map((result) => (
        <DocsResultCard
          key={result.chunk.id}
          result={result}
          onOpenPreview={onOpenPreview}
          onOpenInEditor={onOpenInEditor}
          onOpenInFolder={onOpenInFolder}
        />
      ))}
    </LoadState>
  </div>
);
