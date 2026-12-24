import React, { useEffect, useState } from 'react';
import type { useDocsIndex } from '../../hooks/docs/useDocsIndex';
import type { useDocsSearch } from '../../hooks/docs/useDocsSearch';
import type { useDocsSettings } from '../../hooks/docs/useDocsSettings';
import { ALL_SOURCES_FILTER, filterDocFiles } from '../../utils/docsPageUtils';
import { DocsEmptyIndex } from './DocsEmptyIndex';
import { DocsLibrary } from './DocsLibrary';
import { DocsLibraryHeader } from './DocsLibraryHeader';
import { DocsSearchBar } from './DocsSearchBar';
import { DocsSearchResults } from './DocsSearchResults';
import { DocsSourceChips } from './DocsSourceChips';

interface DocsDocumentsViewProps {
  index: ReturnType<typeof useDocsIndex>;
  settings: ReturnType<typeof useDocsSettings>;
  search: ReturnType<typeof useDocsSearch>;
  onAddFolder: () => void;
  onOpenSettings: () => void;
  onAsk: () => void;
  onAskAbout: (title: string) => void;
}

/** Documentos: ler, buscar, atualizar e adicionar pasta, tudo sobre os arquivos do próprio usuário. */
export const DocsDocumentsView: React.FC<DocsDocumentsViewProps> = ({ index, settings, search, onAddFolder, onOpenSettings, onAsk, onAskAbout }) => {
  const [fileFilter, setFileFilter] = useState<string>('');
  const { status, isIndexing, progress, indexError, handleReindex } = index;
  const hasIndex = !!status && status.totalChunks > 0;
  const allFiles = status?.files ?? [];
  const { sourceFilter, resetSource } = search;
  const files = filterDocFiles(allFiles, sourceFilter, fileFilter);
  const showResults = Boolean(search.searchedQuery);
  const hasSources =
    settings.docFolders.length > 0 || settings.indexProjectsDocs || settings.confluenceSources.length > 0 || settings.jiraSources.length > 0;

  // Fonte removida: volta para todas, senão a lista ficaria vazia sem motivo aparente.
  useEffect(() => {
    if (status && sourceFilter !== ALL_SOURCES_FILTER && !status.sourceLabels.includes(sourceFilter)) resetSource();
  }, [status, sourceFilter, resetSource]);

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3">
      <DocsLibraryHeader
        hasIndex={hasIndex}
        lastIndexedAt={status?.lastIndexedAt}
        isIndexing={isIndexing}
        isAddingFolder={settings.isAddingFolder}
        progress={progress}
        onRefresh={() => void handleReindex()}
        onAddFolder={onAddFolder}
      />

      {indexError && (
        <div role="alert" className="shrink-0 p-3 rounded-xl bg-destructive/10 text-foreground text-xs">
          <span className="font-semibold">Não foi possível atualizar os documentos:</span> {indexError}{' '}
          <button type="button" onClick={onOpenSettings} className="underline font-semibold cursor-pointer">Abrir Configurar</button>
        </div>
      )}

      {hasIndex && (
        <>
          <DocsSearchBar query={search.query} isSearching={search.isSearching} onQueryChange={search.changeQuery} onSearch={search.handleSearch} onAsk={onAsk} />
          <DocsSourceChips files={allFiles} value={sourceFilter} onChange={search.changeSource} />
        </>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto pr-1">
        {!hasIndex && status && (
          <DocsEmptyIndex
            status={status}
            hasSources={hasSources}
            isIndexing={isIndexing}
            progress={progress}
            onAddFolder={onAddFolder}
            onIndex={() => void handleReindex()}
            onOpenSettings={onOpenSettings}
          />
        )}
        {hasIndex && showResults && (
          <DocsSearchResults
            query={search.searchedQuery}
            results={search.results}
            isSearching={search.isSearching}
            error={search.searchError}
            onRetry={search.retrySearch}
            onClearSearch={search.clearSearch}
            onOpenPreview={search.handleOpenPreview}
            onOpenInEditor={search.handleOpenInEditor}
            onOpenInFolder={search.handleOpenInFolder}
          />
        )}
        {hasIndex && !showResults && (
          <DocsLibrary
            files={files}
            fileFilter={fileFilter}
            onFileFilterChange={setFileFilter}
            onOpenPreview={search.handleOpenPreview}
            onAskAbout={onAskAbout}
            onOpenInEditor={search.handleOpenInEditor}
            onOpenInFolder={search.handleOpenInFolder}
          />
        )}
      </div>
    </div>
  );
};
