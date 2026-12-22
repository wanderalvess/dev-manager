import React, { useEffect, useState } from 'react';
import { MarkdownReader } from '../components/MarkdownReader';
import { DocSettingsModal } from '../components/DocSettingsModal';
import type { SettingsTab } from '../components/settings/settingsSearchData';
import { OnboardingTour } from '../components/onboarding/OnboardingTour';
import { usePageTour } from '../components/onboarding/usePageTour';
import { DOCS_TOUR_STEPS, DOCS_TOUR_STORAGE_KEY } from '../components/onboarding/pageTours/docsTour';
import { DocsSourcesPanel } from '../components/docs/DocsSourcesPanel';
import { DocsAreaTabs } from '../components/docs/DocsAreaTabs';
import { DocsCompareView } from '../components/docs/DocsCompareView';
import { DocsDocumentsView } from '../components/docs/DocsDocumentsView';
import { DocsSidebar } from '../components/docs/DocsSidebar';
import { KbChatPanel } from '../components/docs/KbChatPanel';
import { DocsGeneratePanel } from '../components/docs/DocsGeneratePanel';
import { DocsTdnPanel } from '../components/docs/DocsTdnPanel';
import { DocsModelHelpModal } from '../components/docs/modals/DocsModelHelpModal';
import { DocsSyncModal } from '../components/docs/modals/DocsSyncModal';
import { useKbChat, type ChatScope } from '../hooks/docs/useKbChat';
import { useTdnDoc, type TdnDocRequest } from '../hooks/docs/useTdnDoc';
import { usePageRefresh } from '../hooks/app/usePageRefresh';
import { useDocsIndex } from '../hooks/docs/useDocsIndex';
import { useDocsSettings } from '../hooks/docs/useDocsSettings';
import { useDocsSync } from '../hooks/docs/useDocsSync';
import { useDocsSearch } from '../hooks/docs/useDocsSearch';
import { ALL_SOURCES_FILTER, isLocalDoc } from '../utils/docsPageUtils';
import { docsAreaOf, isCompareSection, sectionForArea, type DocsArea, type DocsAreaSpec, type DocsSection } from '../utils/docsAreas';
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
  const [section, setSection] = useState<DocsSection>('library');
  const [lastSections, setLastSections] = useState<Partial<Record<DocsArea, DocsSection>>>({});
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
  const search = useDocsSearch();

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
  // Com documentos já prontos, a pasta nova entra na hora. Na primeira vez, preparar é um clique à parte: pode baixar o modelo.
  const addFolder = async () => {
    if ((await settings.handleAddFolder()) && hasIndex) await index.handleReindex();
  };
  const openModelHelp = () => setShowModelHelp(true);

  const goTo = (next: DocsSection) => {
    if (next !== 'ask') setAskPrefill(null);
    setLastSections((prev) => ({ ...prev, [docsAreaOf(next).id]: next }));
    setSection(next);
  };
  const openArea = (area: DocsAreaSpec) => goTo(sectionForArea(area, lastSections));
  const openAiSettings = onNavigateToSettings && (() => onNavigateToSettings('ai'));

  // A pergunta digitada em Documentos já vai enviada; com outra resposta em andamento, fica no campo para enviar depois.
  const askFromSearch = () => {
    const sourceLabel = search.sourceFilter === ALL_SOURCES_FILTER ? undefined : search.sourceFilter;
    chat.setScope('mine');
    chat.setMineSource(sourceLabel);
    if (chat.isAsking) setAskPrefill({ id: Date.now(), text: search.query, scope: 'mine' });
    else void chat.send(search.query, { scope: 'mine', sourceLabel });
    setSection('ask');
  };
  const askAboutDoc = (title: string) => {
    setAskPrefill({ id: Date.now(), text: `Sobre o documento "${title}": `, scope: 'mine' });
    setSection('ask');
  };

  const sourcesView = (
    <DocsSourcesPanel
      status={status}
      isIndexing={index.isIndexing}
      progress={index.progress}
      indexError={index.indexError}
      settings={settings}
      activeLlmProvider={activeLlmProvider}
      onReindex={index.handleReindex}
      onAddFolder={() => void addFolder()}
      onOpenSettings={() => setShowDocSettingsModal(true)}
      onOpenSync={() => sync.setShowSyncModal(true)}
      onOpenModelHelp={openModelHelp}
      onOpenTour={tour.open}
      onOpenAiSettings={openAiSettings}
    />
  );

  return (
    <div className="h-full flex flex-col md:flex-row gap-4 px-4 py-3 md:px-5 md:py-4 overflow-hidden">
      <DocsSidebar section={section} onOpenArea={openArea} status={status} isIndexing={index.isIndexing} />
      <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-3">
        <DocsAreaTabs section={section} onChange={goTo} />
        {section === 'library' && (
          <DocsDocumentsView index={index} settings={settings} search={search} onAddFolder={() => void addFolder()} onOpenSettings={() => goTo('sources')} onAsk={askFromSearch} onAskAbout={askAboutDoc} />
        )}
        {section === 'ask' && (
          <KbChatPanel
            chat={chat}
            prefill={askPrefill}
            mineSources={status?.sourceLabels ?? []}
            onOpenDocuments={() => goTo('library')}
            onOpenLocal={search.handleOpenPreview}
            onNavigateToSettings={openAiSettings}
          />
        )}
        {/* A chave refaz a carga quando as configurações são salvas (ex.: base recém-conectada). */}
        {isCompareSection(section) && <DocsCompareView key={settingsVersion ?? 0} section={section} onGo={goTo} onNavigateToSettings={openAiSettings} />}
        {section === 'generate' && <DocsGeneratePanel activeLlmProvider={activeLlmProvider} onGo={goTo} onNavigateToSettings={openAiSettings} />}
        {section === 'tdn' && <DocsTdnPanel tdn={tdn} onOpenSettings={onNavigateToSettings} />}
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
          onOpenInEditor={isLocalDoc(search.previewFile.path) ? search.handleOpenInEditor : undefined}
          onOpenInFolder={isLocalDoc(search.previewFile.path) ? search.handleOpenInFolder : undefined}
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
        onAddFolder={addFolder}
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
