import React, { useState, useRef, useMemo, useCallback } from 'react';
import { ScrollText } from 'lucide-react';
import { useCopyToClipboard } from '../hooks/useCopyToClipboard';
import { usePageTour } from '../components/onboarding/usePageTour';
import { LOGS_TOUR_STORAGE_KEY } from '../components/onboarding/pageTours/logsTour';
import { analyzeLogLine } from '../../../shared/logAnalyzerUtils';
import {
  LogLevelFilter,
  findErrorIndices,
  countLogLevels,
  pickNextErrorIndex,
  buildLogExportFileName
} from '../utils/logsFilterUtils';
import { usePageRefresh } from '../hooks/app/usePageRefresh';
import { useLogSources } from '../hooks/logs/useLogSources';
import { useLogScroll } from '../hooks/logs/useLogScroll';
import { useLogStream } from '../hooks/logs/useLogStream';
import { useLogShortcuts } from '../hooks/logs/useLogShortcuts';
import { useLogSourceEditor } from '../hooks/logs/useLogSourceEditor';
import { useLogSearch } from '../hooks/logs/useLogSearch';
import { showToast } from '../components/ToastHost';
import { requestConfirm } from '../components/ui/confirmService';
import { EmptyState, LoadState, UI_PRIMARY_BUTTON_CLASS } from '../components/ui/LoadState';
import { LogsFileBar } from '../components/logs/LogsFileBar';
import { LogsHeader } from '../components/logs/LogsHeader';
import { LogsToolbar } from '../components/logs/LogsToolbar';
import { LogsConsole } from '../components/logs/LogsConsole';
import { LogsFooter } from '../components/logs/LogsFooter';
import { LogsModalsHost } from '../components/logs/LogsModalsHost';
import { LogFontSize } from '../components/logs/LogLine';

interface LogsPageProps {
  isActive?: boolean;
  settingsVersion?: number;
}

export const LogsPage: React.FC<LogsPageProps> = ({ isActive, settingsVersion }) => {
  const tour = usePageTour(LOGS_TOUR_STORAGE_KEY);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [initialLinesCount, setInitialLinesCount] = useState<number>(500);
  const [wordWrap, setWordWrap] = useState<boolean>(true);
  const [fontSize, setFontSize] = useState<LogFontSize>('xs');
  const [levelFilter, setLevelFilter] = useState<LogLevelFilter>('ALL');
  const [activeErrorIndex, setActiveErrorIndex] = useState<number>(-1);

  // Modais
  const [isManageModalOpen, setIsManageModalOpen] = useState<boolean>(false);
  const [isAnalyzerOpen, setIsAnalyzerOpen] = useState<boolean>(false);

  const { copy: copyToClipboard, copiedKey: copyFeedback } = useCopyToClipboard(1800);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const { sources, selectSource, activeSource, persistSources, isLoaded, loadError, reloadSources } = useLogSources(settingsVersion);
  usePageRefresh('logs', reloadSources);
  const activeSourceIdRef = useRef('');
  activeSourceIdRef.current = activeSource.id;
  const {
    isAutoScroll,
    setIsAutoScroll,
    hasNewLinesBelow,
    setHasNewLinesBelow,
    scrollContainerRef,
    isAutoScrollingRef,
    handleScroll,
    scrollToBottom,
    scrollToLine
  } = useLogScroll();
  const { lines, setLines, setStatus, status, pendingCount } = useLogStream({
    activeSource,
    initialLinesCount,
    isActive,
    isPaused,
    isAutoScroll,
    scrollContainerRef,
    isAutoScrollingRef,
    setHasNewLinesBelow,
    setActiveErrorIndex
  });
  const { editingSource, setEditingSource, handleBrowseLogFile, handleSaveSource } = useLogSourceEditor(
    sources,
    persistSources
  );

  const resetLevel = useCallback(() => setLevelFilter('ALL'), []);
  const logSearch = useLogSearch({
    lines,
    levelFilter,
    scrollToLine,
    onResetLevel: resetLevel
  });

  useLogShortcuts({
    isActive,
    searchInputRef,
    setFilterText: logSearch.setFilterText,
    setLines,
    onNextMatch: logSearch.goToNextMatch,
    onPrevMatch: logSearch.goToPrevMatch,
    onClearSearch: logSearch.clearSearch
  });

  const errorIndices = useMemo(() => findErrorIndices(logSearch.displayLines), [logSearch.displayLines]);
  const levelCounts = useMemo(() => countLogLevels(lines), [lines]);

  const detectedExceptionsCount = useMemo(() => {
    let count = 0;
    for (let i = 0; i < lines.length; i++) {
      if (analyzeLogLine(lines[i], i)) count++;
    }
    return count;
  }, [lines]);

  const navigateErrors = (direction: 'next' | 'prev') => {
    if (errorIndices.length === 0) return;
    const nextTarget = pickNextErrorIndex(errorIndices, activeErrorIndex, direction);
    setActiveErrorIndex(nextTarget);
    scrollToLine(nextTarget);
  };

  const handleScrollToLine = (targetLineIndex: number) => {
    setActiveErrorIndex(targetLineIndex);
    logSearch.jumpToLineInContext(targetLineIndex);
  };

  const handleClearFile = async () => {
    const { id, name, filePath } = activeSource;
    if (!window.electronAPI?.clearLogFile || !filePath) return;
    const confirmed = await requestConfirm({
      title: `Zerar o arquivo "${name}"?`,
      message: 'Todo o conteúdo do arquivo é apagado do disco. Não dá para desfazer.',
      details: filePath,
      confirmLabel: 'Zerar arquivo',
      tone: 'danger'
    });
    if (!confirmed) return;

    try {
      if (!(await window.electronAPI.clearLogFile(filePath))) {
        showToast(
          `Não foi possível zerar "${name}". O arquivo pode estar em uso por outro programa, ou não ser .log, .out, .err, .txt ou .trace.`,
          'error'
        );
        return;
      }
      showToast(`Arquivo "${name}" zerado.`, 'success');
      if (activeSourceIdRef.current !== id) return;
      setLines(['--- [ARQUIVO ZERADO PELO HUB] ---']);
      setStatus(await window.electronAPI.checkLogFile(filePath, id));
    } catch (err) {
      showToast(`Não foi possível zerar "${name}": ${(err as Error)?.message || err}`, 'error');
    }
  };

  const openManage = () => {
    setEditingSource(null);
    setIsManageModalOpen(true);
  };

  const handleExportLogs = () => {
    const content = logSearch.displayLines.map((l) => l.text).join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = buildLogExportFileName(activeSource.id);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="h-full w-full flex flex-col gap-3 px-4 py-3 md:px-5 md:py-4">
      <LogsHeader
        hasSources={sources.length > 0}
        status={status}
        isPaused={isPaused}
        onOpenManage={openManage}
        onOpenTour={tour.open}
        onRequestClearFile={() => void handleClearFile()}
      />

      {sources.length === 0 ? (
        <LoadState
          loading={!isLoaded}
          error={loadError}
          errorTitle="Não foi possível carregar os arquivos de log"
          onRetry={() => void reloadSources()}
          isEmpty
          className="flex-1"
          empty={
            <EmptyState
              icon={ScrollText}
              title="Nenhum arquivo de log cadastrado"
              description="Escolha um arquivo e acompanhe as linhas novas aqui, com busca e filtro por nível."
              action={
                <button type="button" onClick={openManage} className={UI_PRIMARY_BUTTON_CLASS}>
                  Cadastrar arquivo de log
                </button>
              }
              className="flex-1"
            />
          }
        />
      ) : (
      <section aria-label="Log" className="flex-1 min-h-0 flex flex-col rounded-xl border border-border overflow-hidden">
      <LogsFileBar
        sources={sources}
        activeSource={activeSource}
        status={status}
        copyFeedback={copyFeedback}
        onSelectSource={selectSource}
        onCopyPath={() => copyToClipboard(activeSource.filePath, 'path')}
      />

      <LogsToolbar
        searchInputRef={searchInputRef}
        filterText={logSearch.filterText}
        isRegex={logSearch.isRegex}
        isCaseSensitive={logSearch.isCaseSensitive}
        invertFilter={logSearch.invertFilter}
        searchMode={logSearch.searchMode}
        contextLines={logSearch.contextLines}
        currentMatchPosition={logSearch.currentMatchPosition}
        totalMatches={logSearch.totalMatches}
        levelFilter={levelFilter}
        totalLines={lines.length}
        levelCounts={levelCounts}
        errorCount={errorIndices.length}
        detectedExceptionsCount={detectedExceptionsCount}
        isPaused={isPaused}
        pendingCount={pendingCount}
        isAutoScroll={isAutoScroll}
        wordWrap={wordWrap}
        copyFeedback={copyFeedback}
        onFilterTextChange={logSearch.setFilterText}
        onToggleCaseSensitive={() => logSearch.setIsCaseSensitive((prev) => !prev)}
        onToggleRegex={() => logSearch.setIsRegex((prev) => !prev)}
        onToggleInvert={() => logSearch.setInvertFilter((prev) => !prev)}
        onSearchModeChange={logSearch.setSearchMode}
        onContextLinesChange={logSearch.setContextLines}
        onNavigateMatch={(dir) => (dir === 'next' ? logSearch.goToNextMatch() : logSearch.goToPrevMatch())}
        onClearSearch={logSearch.clearSearch}
        onLevelChange={setLevelFilter}
        onNavigateErrors={navigateErrors}
        onOpenAnalyzer={() => setIsAnalyzerOpen(true)}
        onTogglePause={() => setIsPaused((prev) => !prev)}
        onToggleAutoScroll={() => {
          if (!isAutoScroll) scrollToBottom();
          else setIsAutoScroll(false);
        }}
        onToggleWrap={() => setWordWrap((prev) => !prev)}
        onClearScreen={() => setLines([])}
        onCopyFiltered={() => copyToClipboard(logSearch.displayLines.map((l) => l.text).join('\n'), 'all')}
        onExport={handleExportLogs}
      />

      <div className="flex-1 relative bg-[#05080E] overflow-hidden flex flex-col">
        <LogsConsole
          scrollContainerRef={scrollContainerRef}
          displayLines={logSearch.displayLines}
          activeOriginalIndex={logSearch.activeOriginalIndex}
          activeErrorIndex={activeErrorIndex}
          status={status}
          filePath={activeSource.filePath}
          hasNewLinesBelow={hasNewLinesBelow}
          filterText={logSearch.filterText}
          invertFilter={logSearch.invertFilter}
          isCaseSensitive={logSearch.isCaseSensitive}
          isRegex={logSearch.isRegex}
          searchMode={logSearch.searchMode}
          hasActiveFilter={Boolean(logSearch.filterText) || levelFilter !== 'ALL'}
          fontSize={fontSize}
          wordWrap={wordWrap}
          onScroll={handleScroll}
          onScrollToBottom={scrollToBottom}
          onOpenAnalyzer={() => setIsAnalyzerOpen(true)}
          onJumpToLineInContext={logSearch.jumpToLineInContext}
        />
        <LogsFooter
          visibleCount={logSearch.displayLines.length}
          totalCount={lines.length}
          filterText={logSearch.filterText}
          invertFilter={logSearch.invertFilter}
          searchMode={logSearch.searchMode}
          matchCount={logSearch.totalMatches}
          contextLines={logSearch.contextLines}
          fontSize={fontSize}
          initialLinesCount={initialLinesCount}
          onFontSizeChange={setFontSize}
          onInitialLinesChange={setInitialLinesCount}
        />
      </div>
      </section>
      )}

      <LogsModalsHost
        isManageModalOpen={isManageModalOpen}
        isAnalyzerOpen={isAnalyzerOpen}
        isTourOpen={tour.isOpen && sources.length > 0}
        sources={sources}
        editingSource={editingSource}
        lines={lines}
        setEditingSource={setEditingSource}
        persistSources={persistSources}
        onBrowseLogFile={handleBrowseLogFile}
        onSaveSource={handleSaveSource}
        onScrollToLine={handleScrollToLine}
        onCloseManage={() => setIsManageModalOpen(false)}
        onCloseAnalyzer={() => setIsAnalyzerOpen(false)}
        onCloseTour={tour.close}
      />
    </div>
  );
};

export default LogsPage;
