import { useCallback, useState } from 'react';
import type { DocSearchResult } from '../../../../shared/types';
import { ALL_SOURCES_FILTER, describeDocContent } from '../../utils/docsPageUtils';

/** Busca no conteúdo e prévia dos documentos do usuário. */
export function useDocsSearch() {
  const [query, setQuery] = useState<string>('');
  const [sourceFilter, setSourceFilter] = useState<string>(ALL_SOURCES_FILTER);
  const [results, setResults] = useState<DocSearchResult[]>([]);
  const [hasSearched, setHasSearched] = useState<boolean>(false);
  const [isSearching, setIsSearching] = useState<boolean>(false);

  const [previewFile, setPreviewFile] = useState<{ path: string; title: string } | null>(null);
  const [previewContent, setPreviewContent] = useState<string>('');
  const [isLoadingPreview, setIsLoadingPreview] = useState<boolean>(false);

  const runSearch = async (source: string) => {
    if (!window.electronAPI || !query.trim()) return;
    setIsSearching(true);
    setHasSearched(true);
    try {
      const options = source !== ALL_SOURCES_FILTER ? { sourceLabel: source } : undefined;
      const data = await window.electronAPI.searchDocs(query.trim(), options);
      setResults(data);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    await runSearch(sourceFilter);
  };

  const resetSource = useCallback(() => setSourceFilter(ALL_SOURCES_FILTER), []);

  /** Troca a fonte; com uma busca na tela, refaz a busca nela. */
  const changeSource = (source: string) => {
    setSourceFilter(source);
    if (hasSearched) void runSearch(source);
  };

  const handleOpenInEditor = (filePath: string) => {
    window.electronAPI?.openDocFile(filePath, 'editor');
  };

  const handleOpenInFolder = (filePath: string) => {
    window.electronAPI?.openDocFile(filePath, 'folder');
  };

  const handleOpenPreview = async (filePath: string, title: string) => {
    setPreviewFile({ path: filePath, title });
    setIsLoadingPreview(true);
    setPreviewContent('');
    try {
      if (window.electronAPI?.readDocContent) {
        const text = await window.electronAPI.readDocContent(filePath);
        setPreviewContent(describeDocContent(text));
      } else {
        setPreviewContent('(Visualizador não disponível no ambiente web)');
      }
    } catch (err: any) {
      setPreviewContent(`Erro ao ler arquivo: ${err?.message || err}`);
    } finally {
      setIsLoadingPreview(false);
    }
  };

  const clearSearch = () => {
    setHasSearched(false);
    setQuery('');
  };

  return {
    query,
    setQuery,
    sourceFilter,
    changeSource,
    resetSource,
    results,
    hasSearched,
    isSearching,
    previewFile,
    setPreviewFile,
    previewContent,
    isLoadingPreview,
    handleSearch,
    handleOpenInEditor,
    handleOpenInFolder,
    handleOpenPreview,
    clearSearch
  };
}
