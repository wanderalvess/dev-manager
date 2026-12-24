import React from 'react';
import { Search, X } from 'lucide-react';
import { QUICK_SEARCH_HINT } from '../../utils/quickLauncherActions';
import { AppLogo } from '../AppLogo';
import { QUICK_LAUNCHER_LIST_ID, quickLauncherOptionId } from './quickLauncherA11y';

interface QuickLauncherSearchBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
  inputRef: React.RefObject<HTMLInputElement>;
  /** Item selecionado na lista, ou null com a lista vazia. */
  activeIndex: number | null;
}

/** Campo de busca do launcher, com botão de limpar e dica de fechamento. */
export const QuickLauncherSearchBar: React.FC<QuickLauncherSearchBarProps> = ({
  search,
  onSearchChange,
  onKeyDown,
  inputRef,
  activeIndex
}) => (
  <div className="p-4 border-b border-border/80 flex items-center space-x-3 bg-muted/30">
    <AppLogo size="xs" />
    <Search className="w-4 h-4 text-muted-foreground shrink-0" />
    <input
      ref={inputRef}
      type="text"
      role="combobox"
      aria-label={QUICK_SEARCH_HINT}
      aria-autocomplete="list"
      aria-expanded={activeIndex !== null}
      aria-controls={QUICK_LAUNCHER_LIST_ID}
      aria-activedescendant={activeIndex === null ? undefined : quickLauncherOptionId(activeIndex)}
      value={search}
      onChange={(e) => onSearchChange(e.target.value)}
      onKeyDown={onKeyDown}
      placeholder={QUICK_SEARCH_HINT}
      className="w-full bg-transparent text-sm text-foreground font-sans placeholder:text-muted-foreground focus:outline-hidden"
    />
    {search && (
      <button
        type="button"
        aria-label="Limpar busca"
        onClick={() => {
          onSearchChange('');
          inputRef.current?.focus();
        }}
        className="p-1 hover:bg-muted rounded-lg text-muted-foreground hover:text-foreground"
      >
        <X className="w-4 h-4" />
      </button>
    )}
    <span className="text-2xs bg-muted px-2 py-1 rounded border border-border/60 text-muted-foreground font-mono whitespace-nowrap">
      Esc fecha
    </span>
  </div>
);
