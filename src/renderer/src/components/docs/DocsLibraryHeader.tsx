import React from 'react';
import { FolderPlus, RefreshCw } from 'lucide-react';
import type { DocsIndexProgress } from '../../../../shared/types';
import { formatAgo } from '../../utils/docsSourcesView';

interface DocsLibraryHeaderProps {
  hasIndex: boolean;
  lastIndexedAt?: string;
  isIndexing: boolean;
  isAddingFolder: boolean;
  progress: DocsIndexProgress | null;
  onRefresh: () => void;
  onAddFolder: () => void;
}

const button =
  'inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground cursor-pointer hover:bg-muted/50 disabled:opacity-50';

/** Título de Documentos, com Adicionar pasta e o Atualizar, que procura nas fontes o que mudou desde o último índice. */
export const DocsLibraryHeader: React.FC<DocsLibraryHeaderProps> = ({ hasIndex, lastIndexedAt, isIndexing, isAddingFolder, progress, onRefresh, onAddFolder }) => {
  const ago = formatAgo(lastIndexedAt);
  const count = progress && progress.total > 0 ? ` ${progress.current}/${progress.total}` : '';

  return (
    <div className="shrink-0 flex flex-wrap items-end justify-between gap-2">
      <div>
        <h1 className="text-lg leading-tight font-bold tracking-tight text-foreground">Documentos</h1>
        <p className="text-xs text-muted-foreground">Os arquivos das suas pastas, projetos Git, Confluence e Jira.</p>
      </div>
      {(hasIndex || isIndexing) && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground tabular-nums mr-1" role="status">
            {isIndexing ? `Procurando mudanças…${count}` : ago && `Atualizado ${ago}`}
          </span>
          <button type="button" onClick={onAddFolder} disabled={isIndexing || isAddingFolder} className={button}>
            <FolderPlus className="w-3.5 h-3.5" /> Adicionar pasta
          </button>
          <button type="button" onClick={onRefresh} disabled={isIndexing} title="Procurar arquivos novos, alterados ou apagados nas suas fontes" className={button}>
            <RefreshCw className={`w-3.5 h-3.5 ${isIndexing ? 'animate-spin' : ''}`} /> Atualizar
          </button>
        </div>
      )}
    </div>
  );
};
