import React from 'react';
import { Search, X, PlusCircle, Shield, Layers } from 'lucide-react';

export type FeatureScopeFilter = 'ALL' | 'WINTHOR' | 'SYSTEM';

interface KarafFeaturesToolbarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  scopeFilter: FeatureScopeFilter;
  onScopeFilterChange: (scope: FeatureScopeFilter) => void;
  isInstallDrawerOpen: boolean;
  onToggleInstallDrawer: () => void;
  /** As contagens só aparecem depois da primeira leitura: antes dela, zero seria mentira. */
  hasLoaded: boolean;
  totalCount: number;
  winthorCount: number;
  systemCount: number;
  filteredCount: number;
}

export const KarafFeaturesToolbar: React.FC<KarafFeaturesToolbarProps> = ({
  searchQuery,
  onSearchChange,
  scopeFilter,
  onScopeFilterChange,
  isInstallDrawerOpen,
  onToggleInstallDrawer,
  hasLoaded,
  totalCount,
  winthorCount,
  systemCount,
  filteredCount
}) => {
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="p-3.5 border-b border-border bg-card/70 flex flex-wrap items-center justify-between gap-3 shrink-0">
      {/* Busca e Filtros de Escopo */}
      <div className="flex items-center gap-2.5 flex-1 min-w-[280px]">
        {/* Campo de Busca */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filtrar por nome, versão, repositório..."
            className="w-full pl-10 pr-9 py-2.5 bg-background border border-input rounded-[10px] text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-hidden focus:border-primary focus:ring-1 focus:ring-primary font-mono transition-colors"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer p-0.5"
              title="Limpar busca" aria-label="Limpar busca"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 text-2xs font-mono px-1.5 py-0.5 rounded bg-muted text-muted-foreground border border-border/80 pointer-events-none select-none">
              /
            </kbd>
          )}
        </div>

        {/* Segmented Control de Escopo */}
        <div className="inline-flex items-center bg-muted/60 p-0.5 rounded-lg border border-border text-xs font-mono">
          <button
            type="button"
            onClick={() => onScopeFilterChange('ALL')}
            className={`px-2.5 py-1 rounded-md transition-all cursor-pointer flex items-center space-x-1.5 ${
              scopeFilter === 'ALL'
                ? 'bg-background text-foreground shadow-2xs font-bold'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Layers className="w-3 h-3" />
            <span>Todas</span>
            {hasLoaded && <span className="text-2xs opacity-70 tabular-nums">({totalCount})</span>}
          </button>

          <button
            type="button"
            onClick={() => onScopeFilterChange('WINTHOR')}
            className={`px-2.5 py-1 rounded-md transition-all cursor-pointer flex items-center space-x-1.5 ${
              scopeFilter === 'WINTHOR'
                ? 'bg-primary/20 text-primary shadow-2xs font-bold'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Shield className="w-3 h-3 text-primary" />
            <span>WinThor</span>
            {hasLoaded && <span className="text-2xs opacity-70 tabular-nums">({winthorCount})</span>}
          </button>

          <button
            type="button"
            onClick={() => onScopeFilterChange('SYSTEM')}
            className={`px-2.5 py-1 rounded-md transition-all cursor-pointer flex items-center space-x-1.5 ${
              scopeFilter === 'SYSTEM'
                ? 'bg-background text-foreground shadow-2xs font-bold'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <span>Sistema</span>
            {hasLoaded && <span className="text-2xs opacity-70 tabular-nums">({systemCount})</span>}
          </button>
        </div>
      </div>

      {/* Instalar feature pelo nome (recarregar fica no cabeçalho) */}
      <div className="flex items-center gap-2">
        {searchQuery && (
          <span className="text-2xs font-mono text-muted-foreground mr-1 tabular-nums">
            {filteredCount} {filteredCount === 1 ? 'resultado' : 'resultados'}
          </span>
        )}

        <button
          type="button"
          onClick={onToggleInstallDrawer}
          className={`px-3 py-1.5 rounded-lg font-mono font-semibold text-xs transition-colors cursor-pointer flex items-center gap-1.5 ${
            isInstallDrawerOpen
              ? 'bg-primary text-white shadow-2xs'
              : 'bg-primary/10 hover:bg-primary/20 text-primary'
          }`}
          title="Abrir painel de instalação de feature"
        >
          <PlusCircle className="w-3.5 h-3.5" />
          <span>{isInstallDrawerOpen ? 'Fechar instalação' : 'Instalar por nome'}</span>
        </button>
      </div>
    </div>
  );
};
