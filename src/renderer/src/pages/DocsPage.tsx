import React, { useEffect, useState } from 'react';
import { MarkdownReader } from '../components/MarkdownReader';
import { DocSettingsModal } from '../components/DocSettingsModal';
import type { SettingsTab } from '../components/settings/settingsSearchData';
import { OnboardingTour } from '../components/onboarding/OnboardingTour';
import { usePageTour } from '../components/onboarding/usePageTour';
import { DOCS_TOUR_STEPS, DOCS_TOUR_STORAGE_KEY } from '../components/onboarding/pageTours/docsTour';
import { DocsSourcesPanel } from '../components/docs/DocsSourcesPanel';
import { DocsSidebar, type DocsSection } from '../components/docs/DocsSidebar';
import { DocsLibrary } from '../components/docs/DocsLibrary';
import { KbChatPanel } from '../components/docs/KbChatPanel';
import { DocsLinksPanel } from '../components/docs/DocsLinksPanel';
import { DocsCoveragePanel } from '../components/docs/DocsCoveragePanel';
import { DocsGeneratePanel } from '../components/docs/DocsGeneratePanel';
import { DocsTdnPanel } from '../components/docs/DocsTdnPanel';
import { KbDivergencePanel } from '../components/docs/KbDivergencePanel';
import { DocsLibraryHeader } from '../components/docs/DocsLibraryHeader';
import { DocsSearchBar } from '../components/docs/DocsSearchBar';
import { DocsEmptyIndex } from '../components/docs/DocsEmptyIndex';
import { DocsSearchResults } from '../components/docs/DocsSearchResults';
import { DocsModelHelpModal } from '../components/docs/modals/DocsModelHelpModal';
import { DocsSyncModal } from '../components/docs/modals/DocsSyncModal';
import { useKbChat, type ChatScope } from '../hooks/docs/useKbChat';
import { useTdnDoc, type TdnDocRequest } from '../hooks/docs/useTdnDoc';
import { usePageRefresh } from '../hooks/app/usePageRefresh';
import { useDocsIndex } from '../hooks/docs/useDocsIndex';
import { useDocsSettings } from '../hooks/docs/useDocsSettings';
import { useDocsSync } from '../hooks/docs/useDocsSync';
import { useDocsSearch } from '../hooks/docs/useDocsSearch';
import { filterDocFiles } from '../utils/docsPageUtils';
import { resolveActiveLlmProvider } from '../utils/llmProviderUtils';

interface DocsPageProps {
  onNavigateToSettings?: (tab: SettingsTab) => void;
  settingsVersion?: number;
  /** Issue vinda de outra tela ("Testar pela issue"): abre a área do TDN já gerando. */
  tdnRequest?: TdnDocRequest | null;
}

export const DocsPage: React.FC<DocsPageProps> = ({ onNavigateToSettings, settingsVersion, tdnRequest }) => {
  const tour = usePageTour(DOCS_TOUR_STORAGE_KEY);
  const [showModelHelp, setShowModelHelp] = useState<boolean>(false);
  const [showDocSettingsModal, setShowDocSettingsModal] = useState<boolean>(false);
  const [fileFilter, setFileFilter] = useState<string>('');
  const [section, setSection] = useState<DocsSection>('library');
  const chat = useKbChat();
  // Fica na página para o rascunho editado não se perder ao trocar de área
  const tdn = useTdnDoc(tdnRequest);
  const [askPrefill, setAskPrefill] = useState<{ id: number; text: string; scope: ChatScope } | null>(null);

  const index = useDocsIndex();
  const settings = useDocsSettings();
  const sync = useDocsSync({
    syncTargets: settings.syncTargets,
    setSyncTargets: settings.setSyncTargets,
    reloadSettings: settings.loadDocSettings
  });
  const activeLlmProvider = resolveActiveLlmProvider(settings.llmProviders, settings.activeLlmProviderId);
  const search = useDocsSearch(activeLlmProvider);

  useEffect(() => {
    if (tdnRequest) setSection('tdn');
  }, [tdnRequest]);

  const { loadStatus } = index;
  const { loadDocSettings } = settings;

  useEffect(() => {
    loadStatus();
    loadDocSettings();
  }, [loadStatus, loadDocSettings]);

  useEffect(() => {
    if (settingsVersion && settingsVersion > 0) {
      loadDocSettings();
      loadStatus();
    }
  }, [settingsVersion, loadDocSettings, loadStatus]);

  const { status } = index;
  const hasIndex = !!status && status.totalChunks > 0;
  // Sem índice, a primeira indexação (que baixa o modelo) continua sendo um pedido explícito. Não espera
  // terminar: pode demorar, e o botão do topo ficaria preso; a própria tela mostra o andamento.
  usePageRefresh('docs', () => {
    if (hasIndex) void index.handleReindex();
    else return Promise.all([loadStatus(), loadDocSettings()]);
  });
  const filteredFiles = filterDocFiles(status?.files || [], search.sourceFilter, fileFilter);
  const openModelHelp = () => setShowModelHelp(true);

  const goToSources = () => setSection('sources');
  const askAboutDoc = (title: string) => {
    setAskPrefill({ id: Date.now(), text: `Sobre o documento "${title}": `, scope: 'mine' });
    setSection('ask');
  };

  const libraryView = (
    <div className="flex-1 min-h-0 flex flex-col gap-3">
      <DocsLibraryHeader
        hasIndex={hasIndex}
        lastIndexedAt={status?.lastIndexedAt}
        isIndexing={index.isIndexing}
        progress={index.progress}
        onRefresh={index.handleReindex}
      />

      {index.indexError && (
        <div className="shrink-0 p-3 rounded-xl bg-destructive/10 text-foreground text-xs">
          <span className="font-semibold">Erro ao indexar documentação:</span> {index.indexError}{' '}
          <button type="button" onClick={goToSources} className="underline font-semibold cursor-pointer">
            Ver em Fontes &amp; índice
          </button>
        </div>
      )}

      <DocsSearchBar
        status={status}
        query={search.query}
        sourceFilter={search.sourceFilter}
        hasIndex={hasIndex}
        hasSearched={search.hasSearched}
        isSearching={search.isSearching}
        isAskingLlm={search.isAskingLlm}
        activeLlmProvider={activeLlmProvider}
        onQueryChange={search.setQuery}
        onSourceFilterChange={search.setSourceFilter}
        onSearch={search.handleSearch}
        onAskLlm={() => search.handleAskLlm()}
      />

      <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-1">
        {!hasIndex && !index.isIndexing && (
          <DocsEmptyIndex hasFolders={settings.docFolders.length > 0} onNavigateToSettings={goToSources} />
        )}

        {hasIndex && search.hasSearched && search.query.trim() && (
          <DocsSearchResults
            query={search.query}
            results={search.results}
            isSearching={search.isSearching}
            catalogCount={filteredFiles.length}
            isAskingLlm={search.isAskingLlm}
            llmAnswer={search.llmAnswer}
            llmError={search.llmError}
            llmSources={search.llmSources}
            activeLlmProvider={activeLlmProvider}
            onAskLlm={search.handleAskLlm}
            onClearSearch={search.clearSearch}
            onNavigateToSettings={onNavigateToSettings && (() => onNavigateToSettings('ai'))}
            onOpenPreview={search.handleOpenPreview}
            onOpenInEditor={search.handleOpenInEditor}
            onOpenInFolder={search.handleOpenInFolder}
          />
        )}

        {hasIndex && (!search.hasSearched || !search.query.trim()) && (
          <DocsLibrary
            allFiles={status?.files || []}
            files={filteredFiles}
            sourceFilter={search.sourceFilter}
            fileFilter={fileFilter}
            onSourceFilterChange={search.setSourceFilter}
            onFileFilterChange={setFileFilter}
            onOpenPreview={search.handleOpenPreview}
            onAskAbout={askAboutDoc}
            onOpenInEditor={search.handleOpenInEditor}
            onOpenInFolder={search.handleOpenInFolder}
          />
        )}
      </div>
    </div>
  );

  const sourcesView = (
    <DocsSourcesPanel
      status={status}
      isIndexing={index.isIndexing}
      progress={index.progress}
      indexError={index.indexError}
      settings={settings}
      activeLlmProvider={activeLlmProvider}
      onReindex={index.handleReindex}
      onOpenSettings={() => setShowDocSettingsModal(true)}
      onOpenSync={() => sync.setShowSyncModal(true)}
      onOpenModelHelp={openModelHelp}
      onOpenTour={tour.open}
      onOpenAiSettings={onNavigateToSettings && (() => onNavigateToSettings('ai'))}
    />
  );

  return (
    <div className="h-full flex flex-col md:flex-row gap-4 px-4 py-3 md:px-5 md:py-4 overflow-hidden">
      <DocsSidebar section={section} onChange={(next) => {
          if (next !== 'ask') setAskPrefill(null);
          setSection(next);
        }} status={status} isIndexing={index.isIndexing} activeLlmProvider={activeLlmProvider} />
      <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-3">
        {section === 'library' && libraryView}
        {section === 'ask' && <KbChatPanel chat={chat} prefill={askPrefill} onNavigateToSettings={onNavigateToSettings && (() => onNavigateToSettings('ai'))} />}
        {section === 'links' && <DocsLinksPanel onNavigateToSettings={onNavigateToSettings && (() => onNavigateToSettings('ai'))} />}
        {section === 'coverage' && <DocsCoveragePanel onGo={setSection} />}
        {section === 'generate' && <DocsGeneratePanel activeLlmProvider={activeLlmProvider} onGo={setSection} onNavigateToSettings={onNavigateToSettings && (() => onNavigateToSettings('ai'))} />}
        {section === 'tdn' && <DocsTdnPanel tdn={tdn} onOpenSettings={onNavigateToSettings} />}
        {section === 'divergences' && <KbDivergencePanel />}
        {section === 'sources' && sourcesView}
      </div>

      {/* Modal de Leitura / Prévia Estilizada Markdown */}
      {search.previewFile && (
        <MarkdownReader
          title={search.previewFile.title}
          filePath={search.previewFile.path}
          content={search.previewContent}
          isLoading={search.isLoadingPreview}
          onClose={() => search.setPreviewFile(null)}
          onOpenInEditor={search.handleOpenInEditor}
          onOpenInFolder={search.handleOpenInFolder}
        />
      )}

      {showModelHelp && <DocsModelHelpModal onClose={() => setShowModelHelp(false)} />}

      {sync.showSyncModal && (
        <DocsSyncModal
          status={status}
          hasIndex={hasIndex}
          syncTargets={settings.syncTargets}
          isSyncing={sync.isSyncing}
          syncProgress={sync.syncProgress}
          syncResults={sync.syncResults}
          editingTarget={sync.editingTarget}
          onEditingTargetChange={sync.setEditingTarget}
          onClose={sync.closeSyncModal}
          onSyncNow={sync.handleSyncNow}
          onSaveTarget={sync.handleSaveTarget}
          onDeleteTarget={sync.handleDeleteTarget}
          onToggleTargetEnabled={sync.handleToggleTargetEnabled}
        />
      )}

      {/* Modal de Configurações de Documentação & LLM */}
      <DocSettingsModal
        isOpen={showDocSettingsModal}
        onClose={() => setShowDocSettingsModal(false)}
        status={status}
        onOpenModelHelp={openModelHelp}
        docFolders={settings.docFolders}
        indexProjectsDocs={settings.indexProjectsDocs}
        autoReindexOnChange={settings.autoReindexOnChange}
        isAddingFolder={settings.isAddingFolder}
        onToggleIndexProjects={settings.handleToggleIndexProjects}
        onToggleAutoReindex={settings.handleToggleAutoReindex}
        onAddFolder={settings.handleAddFolder}
        onRemoveFolder={settings.handleRemoveFolder}
        confluenceSources={settings.confluenceSources}
        onSaveConfluenceSource={settings.handleSaveConfluenceSource}
        onDeleteConfluenceSource={settings.handleDeleteConfluenceSource}
        onToggleConfluenceEnabled={settings.handleToggleConfluenceEnabled}
        onTestConfluenceConnection={settings.handleTestConfluenceConnection}
        jiraSources={settings.jiraSources}
        onSaveJiraSource={settings.handleSaveJiraSource}
        onDeleteJiraSource={settings.handleDeleteJiraSource}
        onToggleJiraEnabled={settings.handleToggleJiraEnabled}
        onTestJiraConnection={settings.handleTestJiraConnection}
        llmProviders={settings.llmProviders}
        activeLlmProviderId={settings.activeLlmProviderId}
        onOpenAiSettings={
          onNavigateToSettings
            ? () => {
                setShowDocSettingsModal(false);
                onNavigateToSettings('ai');
              }
            : undefined
        }
      />

      <OnboardingTour
        steps={DOCS_TOUR_STEPS}
        isOpen={tour.isOpen}
        onClose={tour.close}
        storageKey={DOCS_TOUR_STORAGE_KEY}
      />
    </div>
  );
};
