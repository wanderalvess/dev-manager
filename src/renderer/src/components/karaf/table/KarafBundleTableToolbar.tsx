import React from 'react';
import { Search } from 'lucide-react';

interface KarafBundleTableToolbarProps {
  search: string;
  onSearchChange: (search: string) => void;
  searchRef: React.RefObject<HTMLInputElement>;
  filteredCount: number;
  totalCount: number;
}

export const KarafBundleTableToolbar: React.FC<KarafBundleTableToolbarProps> = ({
  search,
  onSearchChange,
  searchRef,
  filteredCount,
  totalCount
}) => (
  <div className="px-4 sm:px-6 py-2 border-b border-border/70 bg-card flex items-center justify-between gap-3 shrink-0">
    <div className="relative flex-1 max-w-2xl">
      <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-muted-foreground" />
      <input
        ref={searchRef}
        type="text"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder="Buscar por ID, nome, versão ou symbolic name"
        className="w-full bg-background border border-input rounded-[10px] pl-9 pr-12 py-2.5 text-sm text-foreground focus:outline-hidden font-mono transition"
      />
      <div className="absolute right-2.5 top-1.5 text-2xs font-mono text-muted-foreground bg-muted/60 px-1 py-0.2 rounded border border-border/60 pointer-events-none">
        /
      </div>
    </div>

    <span className="text-xs text-muted-foreground font-mono tabular-nums font-medium">
      {filteredCount} de {totalCount} bundles
    </span>
  </div>
);
