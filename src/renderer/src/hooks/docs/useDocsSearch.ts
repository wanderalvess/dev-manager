import { useCallback, useRef, useState } from 'react';
import type { DocSearchResult } from '../../../../shared/types';
import { ALL_SOURCES_FILTER, describeDocContent } from '../../utils/docsPageUtils';
import { ipcErrorText } from '../../utils/ipcErrorText';

/** Busca no conteúdo e prévia dos documentos do usuário. */
export function useDocsSearch() {
  const [query, setQuery] = useState<string>('');
  /** Texto da busca que está na tela; '' = nenhuma busca. O campo pode já ter outra coisa digitada. */
  const [searchedQuery, setSearchedQuery] = useState<string>('');
  const [sourceFilter, setSourceFilter] = useState<string>(ALL_SOURCES_FILTER);
  const [results, setResults] = useState<DocSearchResult[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  // Só a resposta do pedido mais recente vale.
  const searchRequest = useRef(0);
  const previewRequest = useRef(0);

  const [previewFile, setPreviewFile] = useState<{ path: string; title: string } | null>(null);
  const [previewContent, setPreviewContent] = useState<string>('');
  const [isLoadingPreview, setIsLoadingPreview] = useState<boolean>(false);

  const runSearch = async (text: string, source: string) => {
    if (!window.electronAPI || !text) return;
    const request = ++searchRequest.current;
    setSearchedQuery(text);
    setResults([]);
    setSearchError(null);
    setIsSearching(true);
    try {
      const options = source !== ALL_SOURCES_FILTER ? { sourceLabel: source } : undefined;
      const data = await window.electronAPI.searchDocs(text, options);
      if (request === searchRequest.current) setResults(data);
    } catch (err) {
      if (request === searchRequest.current) setSearchError(ipcErrorText(err));
    } finally {
      if (request === searchRequest.current) setIsSearching(false);
    }
  };

  const clearSearch = () => {
    searchRequest.current++;
    setQuery('');
    setSearchedQuery('');
    setResults([]);
    setSearchError(null);
    setIsSearching(false);
  };

  /** Apagar o texto todo é o mesmo que limpar a busca. */
  const changeQuery = (value: string) => {
    if (value) setQuery(value);
    else clearSearch();
  };

  const handleSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    await runSearch(query.trim(), sourceFilter);
  };

  const retrySearch = () => void runSearch(searchedQuery, sourceFilter);

  const resetSource = useCallback(() => setSourceFilter(ALL_SOURCES_FILTER), []);

  /** Troca a fonte; com uma busca na tela, refaz a mesma busca nela. */
  const changeSource = (source: string) => {
    setSourceFilter(source);
    if (searchedQuery) void runSearch(searchedQuery, source);
  };

  const handleOpenInEditor = (filePath: string) => {
    window.electronAPI?.openDocFile(filePath, 'editor');
  };

  const handleOpenInFolder = (filePath: string) => {
    window.electronAPI?.openDocFile(filePath, 'folder');
  };

  const handleOpenPreview = async (filePath: string, title: string) => {
    const request = ++previewRequest.current;
    const show = (content: string) => {
      if (request === previewRequest.current) setPreviewContent(content);
    };
    setPreviewFile({ path: filePath, title });
    setIsLoadingPreview(true);
    setPreviewContent('');
    try {
      if (window.electronAPI?.readDocContent) {
        show(describeDocContent(await window.electronAPI.readDocContent(filePath)));
      } else {
        show('(Visualizador não disponível no ambiente web)');
      }
    } catch (err) {
      show(`Erro ao ler arquivo: ${ipcErrorText(err)}`);
    } finally {
      if (request === previewRequest.current) setIsLoadingPreview(false);
    }
  };

  return {
    query,
    changeQuery,
    searchedQuery,
    sourceFilter,
    changeSource,
    resetSource,
    results,
    searchError,
    isSearching,
    previewFile,
    setPreviewFile,
    previewContent,
    isLoadingPreview,
    handleSearch,
    retrySearch,
    handleOpenInEditor,
    handleOpenInFolder,
    handleOpenPreview,
    clearSearch
  };
}
