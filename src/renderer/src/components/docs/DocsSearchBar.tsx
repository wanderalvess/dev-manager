import React from 'react';
import { Search, Sparkles, X } from 'lucide-react';

interface DocsSearchBarProps {
  query: string;
  isSearching: boolean;
  onQueryChange: (value: string) => void;
  onSearch: (e?: React.FormEvent) => Promise<void>;
  /** Leva a pergunta para a área Perguntar, que é o único lugar com IA. */
  onAsk: () => void;
}

export const DocsSearchBar: React.FC<DocsSearchBarProps> = ({ query, isSearching, onQueryChange, onSearch, onAsk }) => (
  <form onSubmit={onSearch} className="shrink-0 flex flex-wrap items-center gap-2">
    <div className="relative flex-1 min-w-[280px]" data-tour="search-input">
      <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-3" aria-hidden="true" />
      <input
        type="text"
        aria-label="Buscar no conteúdo dos documentos"
        placeholder="Buscar no conteúdo dos documentos…"
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        className="w-full h-10 bg-card border border-input rounded-[10px] pl-10 pr-9 text-sm text-foreground placeholder-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring"
      />
      {query && (
        <button type="button" onClick={() => onQueryChange('')} className="absolute right-3 top-3 text-muted-foreground hover:text-foreground cursor-pointer" title="Limpar busca" aria-label="Limpar busca">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
    <button
      type="submit"
      data-tour="search-submit-button"
      disabled={isSearching || !query.trim()}
      className="h-10 px-4 bg-primary hover:bg-primary/90 text-primary-foreground rounded-[10px] text-sm font-medium transition-colors disabled:opacity-50 cursor-pointer"
    >
      {isSearching ? 'Buscando…' : 'Buscar'}
    </button>
    <button
      type="button"
      onClick={onAsk}
      disabled={!query.trim()}
      title="Abrir a área Perguntar com este texto; a IA responde com base nos seus documentos"
      className="h-10 px-4 bg-card hover:bg-muted border border-border rounded-[10px] text-sm font-medium text-foreground transition-colors inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
    >
      <Sparkles className="w-4 h-4" /> Perguntar à IA
    </button>
  </form>
);
