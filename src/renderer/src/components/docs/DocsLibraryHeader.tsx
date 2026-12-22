import React from 'react';
import { RefreshCw } from 'lucide-react';
import type { DocsIndexProgress } from '../../../../shared/types';
import { formatAgo } from '../../utils/docsSourcesView';

interface DocsLibraryHeaderProps {
  hasIndex: boolean;
  lastIndexedAt?: string;
  isIndexing: boolean;
  progress: DocsIndexProgress | null;
  onRefresh: () => void;
}

/** Título da Biblioteca com o Atualizar, que procura no disco e nas fontes o que mudou desde o último índice. */
export const DocsLibraryHeader: React.FC<DocsLibraryHeaderProps> = ({ hasIndex, lastIndexedAt, isIndexing, progress, onRefresh }) => {
  const ago = formatAgo(lastIndexedAt);
  const count = progress && progress.total > 0 ? ` ${progress.current}/${progress.total}` : '';

  return (
    <div className="shrink-0 flex flex-wrap items-end justify-between gap-2">
      <div>
        <h1 className="text-lg leading-tight font-bold tracking-tight text-foreground">Biblioteca</h1>
        <p className="text-xs text-muted-foreground">Todos os seus documentos, de todas as fontes, em um lugar só.</p>
      </div>
      {(hasIndex || isIndexing) && (
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground tabular-nums" role="status">
            {isIndexing ? `Procurando mudanças…${count}` : ago && `Atualizado ${ago}`}
          </span>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isIndexing}
            title="Procurar arquivos novos, alterados ou apagados nas suas fontes"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground cursor-pointer hover:bg-muted/50 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isIndexing ? 'animate-spin' : ''}`} /> Atualizar
          </button>
        </div>
      )}
    </div>
  );
};
