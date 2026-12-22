import React from 'react';
import { Search } from 'lucide-react';
import type { DocSearchResult } from '../../../../shared/types';
import { DocsResultCard } from './DocsResultCard';

interface DocsSearchResultsProps {
  query: string;
  results: DocSearchResult[];
  isSearching: boolean;
  onClearSearch: () => void;
  onOpenPreview: (filePath: string, title: string) => void;
  onOpenInEditor: (filePath: string) => void;
  onOpenInFolder: (filePath: string) => void;
}

export const DocsSearchResults: React.FC<DocsSearchResultsProps> = ({
  query,
  results,
  isSearching,
  onClearSearch,
  onOpenPreview,
  onOpenInEditor,
  onOpenInFolder
}) => (
  <div className="space-y-3" data-tour="search-results-list">
    <div className="flex items-center justify-between pb-1 px-1">
      <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
        <Search className="w-3.5 h-3.5 text-primary" />
        Resultados para "{query.trim()}" ({results.length})
      </span>
      <button
        onClick={onClearSearch}
        className="text-2xs text-primary hover:underline font-semibold cursor-pointer"
      >
        ← Ver todos os documentos
      </button>
    </div>

    {!isSearching && results.length === 0 && (
      <div className="cockpit-panel rounded-xl p-8 text-center border border-border">
        <p className="text-xs text-muted-foreground">Nenhum resultado encontrado para essa busca.</p>
      </div>
    )}

    {results.map((result) => (
      <DocsResultCard
        key={result.chunk.id}
        result={result}
        onOpenPreview={onOpenPreview}
        onOpenInEditor={onOpenInEditor}
        onOpenInFolder={onOpenInFolder}
      />
    ))}
  </div>
);
