import React from 'react';
import { Search, X } from 'lucide-react';
import type { SettingsSearchEntry } from './settingsSearchData';
import { SETTINGS_SECTIONS } from './settingsSections';
import { getAppPage } from '../../utils/appPages';

interface SettingsSearchBarProps {
  query: string;
  onQueryChange: (query: string) => void;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  results: SettingsSearchEntry[];
  onSelectResult: (entry: SettingsSearchEntry) => void;
}

export const SettingsSearchBar: React.FC<SettingsSearchBarProps> = ({
  query,
  onQueryChange,
  isOpen,
  onOpenChange,
  results,
  onSelectResult
}) => {
  const clear = () => {
    onQueryChange('');
    onOpenChange(false);
  };
  return (
    <div className="relative shrink-0">
      <div className="relative">
        <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
        <input
          aria-label="Buscar em Configurações"
          type="text"
          value={query}
          onChange={(e) => {
            onQueryChange(e.target.value);
            onOpenChange(true);
          }}
          onFocus={() => onOpenChange(true)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') clear();
            else if (e.key === 'Enter' && results.length > 0) onSelectResult(results[0]);
          }}
          placeholder="Buscar um ajuste"
          className="w-full h-9 bg-card border border-border rounded-lg pl-9 pr-9 text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring"
        />
        {query && (
          <button
            type="button"
            onClick={clear}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 h-6 w-6 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            title="Limpar busca"
            aria-label="Limpar busca"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {isOpen && query.trim() && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => onOpenChange(false)} />
          <div className="absolute left-0 z-50 mt-1.5 w-96 max-w-[calc(100vw-2rem)] max-h-[60vh] overflow-y-auto rounded-xl border border-border bg-card p-1.5 shadow-lg">
            {results.length === 0 ? (
              <p className="px-2.5 py-2 text-xs text-muted-foreground">Nenhum ajuste encontrado para "{query}".</p>
            ) : (
              results.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onSelectResult(entry)}
                  className="block w-full rounded-lg px-2.5 py-2 text-left hover:bg-muted transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <span className="block text-[13px] font-medium text-foreground">{entry.label}</span>
                  <span className="block text-xs text-muted-foreground">
                    {entry.page ? `Tela ${getAppPage(entry.page).label}` : SETTINGS_SECTIONS[entry.tab].label}
                  </span>
                </button>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
};
