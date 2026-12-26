import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Sparkles } from 'lucide-react';
import { OnboardingTour } from '../components/onboarding/OnboardingTour';
import { usePageTour } from '../components/onboarding/usePageTour';
import { SETTINGS_TOUR_STEPS, SETTINGS_TOUR_STORAGE_KEY } from '../components/onboarding/pageTours/settingsTour';
import { LoadState } from '../components/ui/LoadState';
import { PageHeader } from '../components/ui/PageHeader';
import { SETTINGS_BUTTON_CLASS } from '../components/settings/SettingsCard';
import type { SettingsTab } from '../components/settings/settingsSections';
import { SettingsSectionNav } from '../components/settings/SettingsSectionNav';
import { SettingsSectionHeader } from '../components/settings/SettingsSectionHeader';
import { SettingsSectionContent } from '../components/settings/SettingsSectionContent';
import { SettingsSaveBar } from '../components/settings/SettingsSaveBar';
import { SettingsSearchBar } from '../components/settings/SettingsSearchBar';
import { useSettingsDraft } from '../hooks/settings/useSettingsDraft';
import { usePathValidation } from '../hooks/settings/usePathValidation';
import { useLauncherRows } from '../hooks/settings/useLauncherRows';
import { useTrackedLists } from '../hooks/settings/useTrackedLists';
import { useLlmProviders } from '../hooks/settings/useLlmProviders';
import { useEnvironmentProfiles } from '../hooks/settings/useEnvironmentProfiles';
import { useSettingsImportExport } from '../hooks/settings/useSettingsImportExport';
import { useSettingsSearch } from '../hooks/settings/useSettingsSearch';
import { useSetupChecklist } from '../hooks/settings/useSetupChecklist';
import { computeSectionStatuses } from '../utils/settingsSectionStatus';
import { clearPendingSettingsTab, onSettingsTabRequested, peekPendingSettingsTab } from '../utils/settingsDeepLink';
import { useTabActivity } from '../hooks/app/useTabActivity';

interface SettingsPageProps {
  isActive: boolean;
  settingsVersion: number;
  onSettingsSaved?: () => void;
  onNavigate?: (tab: string) => void;
}

const BANNER_BASE = 'px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 shrink-0';

/**
 * Orquestra a tela de Configurações: nome, busca e seções na coluna da esquerda; a seção ativa à direita, com o nome
 * dela fixo no topo e uma barra de salvar única no rodapé. O estado e as regras vivem nos hooks de `hooks/settings`;
 * cada seção monta as abas de `components/settings/tabs` em `SettingsSectionContent`.
 */
export const SettingsPage: React.FC<SettingsPageProps> = ({ isActive, settingsVersion, onSettingsSaved, onNavigate }) => {
  const tour = usePageTour(SETTINGS_TOUR_STORAGE_KEY);
  const [activeTab, setActiveTab] = useState<SettingsTab>(() => peekPendingSettingsTab() ?? 'overview');
  useEffect(() => {
    clearPendingSettingsTab();
    return onSettingsTabRequested(setActiveTab);
  }, []);

  const draft = useSettingsDraft({ onSettingsSaved, isActive, settingsVersion });
  useTabActivity('settings', 'unsaved', 'Alterações não salvas', draft.changedCount > 0);
  const { settings, setSettings, loadedSettings } = draft;
  const paths = usePathValidation(settings, setSettings);
  const launcher = useLauncherRows(setSettings);
  const lists = useTrackedLists(settings, setSettings);
  const llm = useLlmProviders(settings, setSettings);
  const envProfiles = useEnvironmentProfiles(settings, draft.saveNow, paths.validateAllPaths);
  const importExport = useSettingsImportExport(draft.reload, draft.changedCount > 0, onSettingsSaved);
  const search = useSettingsSearch(activeTab, setActiveTab, onNavigate);
  const setup = useSetupChecklist(settings, paths.pathStatuses, setActiveTab, onNavigate);
  const statuses = useMemo(() => computeSectionStatuses(setup.checklist, settings), [setup.checklist, settings]);

  // A cada (re)carga do disco: valida os caminhos e atualiza o editor de launchers
  const { validateAllPaths } = paths;
  const { resetRows, syncRows } = launcher;
  useEffect(() => {
    if (!loadedSettings) return;
    syncRows(loadedSettings.routineLauncherMap);
    void validateAllPaths(loadedSettings);
  }, [loadedSettings, syncRows, validateAllPaths]);

  const handleDiscard = () => {
    const saved = draft.discard();
    if (!saved) return;
    resetRows(saved.routineLauncherMap);
    void validateAllPaths(saved);
  };

  // Trocar de seção volta o conteúdo ao topo (a busca rola até o campo depois disso)
  const contentRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0 });
  }, [activeTab]);

  const handleAutoDetect = async () => {
    await paths.handleAutoDetect();
    setActiveTab('dirs');
  };
  const showDetect = activeTab === 'overview' || activeTab === 'dirs';

  return (
    <div className="h-full w-full flex flex-col gap-3 px-4 py-3 md:px-5 md:py-4 overflow-hidden">
      {draft.status !== 'ready' ? (
        <>
          <PageHeader page="settings" />
          <LoadState
            loading={draft.status === 'loading'}
            loadingLabel="Lendo as configurações…"
            error={draft.loadError}
            errorTitle="Não foi possível ler as configurações"
            onRetry={() => void draft.reload()}
            className="flex-1"
          />
        </>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col md:flex-row gap-4 md:gap-6">
          <SettingsSectionNav
            activeTab={activeTab}
            onTabChange={setActiveTab}
            statuses={statuses}
            header={<PageHeader page="settings" />}
            search={
              <SettingsSearchBar
                query={search.query}
                onQueryChange={search.setQuery}
                isOpen={search.isOpen}
                onOpenChange={search.setIsOpen}
                results={search.results}
                onSelectResult={search.selectResult}
              />
            }
          />

          <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-3">
            <SettingsSectionHeader
              tab={activeTab}
              onOpenTour={tour.open}
              actions={
                showDetect && (
                  <button
                    data-tour="auto-detect-button"
                    type="button"
                    onClick={() => void handleAutoDetect()}
                    disabled={paths.isDetecting}
                    className={SETTINGS_BUTTON_CLASS}
                  >
                    <Sparkles className={`w-3.5 h-3.5 text-primary ${paths.isDetecting ? 'animate-pulse' : ''}`} aria-hidden="true" />
                    {paths.isDetecting ? 'Detectando…' : 'Detectar caminhos'}
                  </button>
                )
              }
            />

            <div ref={contentRef} className="flex-1 min-h-0 overflow-y-auto px-1 -mx-1">
              <div className="w-full flex flex-col gap-4 min-h-full">
                {importExport.statusMessage && (
                  <div role="status" className={`${BANNER_BASE} bg-success/10 border-success/30 text-success`}>
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{importExport.statusMessage}</span>
                  </div>
                )}

                {draft.saveError && (
                  <div role="alert" className={`${BANNER_BASE} bg-danger/10 border-danger/30 text-danger`}>
                    <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Não foi possível salvar as configurações: {draft.saveError}</span>
                  </div>
                )}

                {/* As grades das seções medem esta coluna, não a janela */}
                <div className="flex-1 @container">
                  <SettingsSectionContent
                    tab={activeTab}
                    settings={settings}
                    setSettings={setSettings}
                    paths={paths}
                    launcher={launcher}
                    lists={lists}
                    llm={llm}
                    envProfiles={envProfiles}
                    importExport={importExport}
                    setup={setup}
                    onOpenSection={setActiveTab}
                    onNavigate={onNavigate}
                  />
                </div>

                <SettingsSaveBar
                  changedCount={draft.changedCount}
                  isSaving={draft.isSaving}
                  savedSuccess={draft.savedSuccess}
                  onDiscard={handleDiscard}
                  onSave={() => void draft.handleSave()}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      <OnboardingTour
        steps={SETTINGS_TOUR_STEPS}
        isOpen={tour.isOpen && draft.status === 'ready'}
        onClose={tour.close}
        storageKey={SETTINGS_TOUR_STORAGE_KEY}
      />
    </div>
  );
};
