import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  LogSearchMode,
  LogContextLines,
  LogSearchFilter,
  LogDisplayLine,
  resolveDisplayLines,
  pickNextMatchIndex
} from '../../utils/logsSearchUtils';
import { LogLevelFilter } from '../../utils/logsFilterUtils';

interface UseLogSearchParams {
  lines: string[];
  levelFilter: LogLevelFilter;
  scrollToLine: (lineIndex: number) => void;
  /** Volta o nível para "Todos", para o salto alcançar uma linha escondida por ele. */
  onResetLevel: () => void;
}

export interface UseLogSearchResult {
  filterText: string;
  isRegex: boolean;
  isCaseSensitive: boolean;
  invertFilter: boolean;
  searchMode: LogSearchMode;
  contextLines: LogContextLines;
  activeOriginalIndex: number | null;
  displayLines: LogDisplayLine[];
  matchIndices: number[];
  currentMatchPosition: number;
  totalMatches: number;
  setFilterText: (text: string) => void;
  setIsRegex: (fn: (prev: boolean) => boolean) => void;
  setIsCaseSensitive: (fn: (prev: boolean) => boolean) => void;
  setInvertFilter: (fn: (prev: boolean) => boolean) => void;
  setSearchMode: (mode: LogSearchMode) => void;
  setContextLines: (lines: LogContextLines) => void;
  goToNextMatch: () => void;
  goToPrevMatch: () => void;
  jumpToLineInContext: (originalIndex: number) => void;
  clearSearch: () => void;
}

export function useLogSearch({ lines, levelFilter, scrollToLine, onResetLevel }: UseLogSearchParams): UseLogSearchResult {
  const [filterText, setFilterTextState] = useState<string>('');
  const [isRegex, setIsRegex] = useState<boolean>(false);
  const [isCaseSensitive, setIsCaseSensitive] = useState<boolean>(false);
  const [invertFilter, setInvertFilter] = useState<boolean>(false);
  const [searchMode, setSearchMode] = useState<LogSearchMode>('find');
  const [contextLines, setContextLines] = useState<LogContextLines>(1);
  const [activeOriginalIndex, setActiveOriginalIndex] = useState<number | null>(null);
  /** Linha pedida num salto, à espera de os filtros saírem e ela aparecer na tela. */
  const [pendingLine, setPendingLine] = useState<number | null>(null);
  /** Linha escolhida num salto: fica marcada mesmo sem ser resultado da busca, até a próxima busca ou navegação. */
  const jumpedLineRef = useRef<number | null>(null);

  const setFilterText = useCallback((text: string) => {
    jumpedLineRef.current = null;
    setFilterTextState(text);
  }, []);

  const searchFilter = useMemo<LogSearchFilter>(
    () => ({
      levelFilter,
      filterText,
      isRegex,
      isCaseSensitive,
      invertFilter,
      searchMode,
      contextLines
    }),
    [levelFilter, filterText, isRegex, isCaseSensitive, invertFilter, searchMode, contextLines]
  );

  const { displayLines, matchIndices } = useMemo(
    () => resolveDisplayLines(lines, searchFilter),
    [lines, searchFilter]
  );

  // Mantém o índice ativo consistente com os matches atuais
  useEffect(() => {
    if (activeOriginalIndex !== null && activeOriginalIndex === jumpedLineRef.current && activeOriginalIndex < lines.length) return;
    if (matchIndices.length === 0) {
      setActiveOriginalIndex(null);
      return;
    }

    if (activeOriginalIndex === null || !matchIndices.includes(activeOriginalIndex)) {
      const first = matchIndices[0];
      setActiveOriginalIndex(first);
      if (searchMode === 'find' && filterText.trim()) {
        scrollToLine(first);
      }
    }
  }, [matchIndices, lines.length, activeOriginalIndex, searchMode, filterText, scrollToLine]);

  // Roda depois de o DOM ter a lista sem filtro, então a linha pedida já existe para rolar até ela
  useEffect(() => {
    if (pendingLine === null || searchMode !== 'find' || levelFilter !== 'ALL') return;
    setPendingLine(null);
    if (!displayLines.some((line) => line.originalIndex === pendingLine)) return;
    jumpedLineRef.current = pendingLine;
    setActiveOriginalIndex(pendingLine);
    scrollToLine(pendingLine);
  }, [pendingLine, displayLines, searchMode, levelFilter, scrollToLine]);

  const goToNextMatch = useCallback(() => {
    if (matchIndices.length === 0) return;
    jumpedLineRef.current = null;
    const current = activeOriginalIndex !== null ? activeOriginalIndex : -1;
    const next = pickNextMatchIndex(matchIndices, current, 'next');
    setActiveOriginalIndex(next);
    scrollToLine(next);
  }, [matchIndices, activeOriginalIndex, scrollToLine]);

  const goToPrevMatch = useCallback(() => {
    if (matchIndices.length === 0) return;
    jumpedLineRef.current = null;
    const current = activeOriginalIndex !== null ? activeOriginalIndex : matchIndices[0];
    const prev = pickNextMatchIndex(matchIndices, current, 'prev');
    setActiveOriginalIndex(prev);
    scrollToLine(prev);
  }, [matchIndices, activeOriginalIndex, scrollToLine]);

  const jumpToLineInContext = useCallback(
    (originalIndex: number) => {
      setSearchMode('find');
      onResetLevel();
      setPendingLine(originalIndex);
    },
    [onResetLevel]
  );

  const clearSearch = useCallback(() => {
    setFilterText('');
    setActiveOriginalIndex(null);
  }, [setFilterText]);

  /** 0 quando a linha marcada veio de um salto e não é resultado da busca. */
  const currentMatchPosition = useMemo(
    () => (activeOriginalIndex === null ? 0 : matchIndices.indexOf(activeOriginalIndex) + 1),
    [matchIndices, activeOriginalIndex]
  );

  return {
    filterText,
    isRegex,
    isCaseSensitive,
    invertFilter,
    searchMode,
    contextLines,
    activeOriginalIndex,
    displayLines,
    matchIndices,
    currentMatchPosition,
    totalMatches: matchIndices.length,
    setFilterText,
    setIsRegex,
    setIsCaseSensitive,
    setInvertFilter,
    setSearchMode,
    setContextLines,
    goToNextMatch,
    goToPrevMatch,
    jumpToLineInContext,
    clearSearch
  };
}
