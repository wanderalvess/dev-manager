import React, { Suspense, lazy, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { ServiceStatus, GitProjectInfo } from '../../../../shared/types';
import { QualityValidationProvider } from '../../hooks/quality/page/QualityValidationContext';
import { ZEPHYR_PUBLISH_QUESTION } from '../../utils/helpQuestions';
import { requestSettingsTab } from '../../utils/settingsDeepLink';
import { onRoutinesAreaRequested } from '../../utils/routinesDeepLink';
import type { TdnDocRequest } from '../../hooks/docs/useTdnDoc';
import type { SettingsTab } from '../settings/settingsSearchData';

// Code-split cada página: cada aba só baixa/parseia seu próprio bundle na primeira
// vez que é visitada (visitedTabs em conjunto com isso evita tanto o parse quanto o
// download antecipado de todas as ~10 páginas no startup do app).
const EnvironmentPage = lazy(() => import('../../pages/EnvironmentPage').then((m) => ({ default: m.EnvironmentPage })));
const DatabasePage = lazy(() => import('../../pages/DatabasePage').then((m) => ({ default: m.DatabasePage })));
const BackupsPage = lazy(() => import('../../pages/BackupsPage').then((m) => ({ default: m.BackupsPage })));
const ContainersPage = lazy(() => import('../../pages/ContainersPage').then((m) => ({ default: m.ContainersPage })));
const TerminalServersPage = lazy(() =>
  import('../../pages/TerminalServersPage').then((m) => ({ default: m.TerminalServersPage }))
);
const WinthorPage = lazy(() => import('../../pages/WinthorPage').then((m) => ({ default: m.WinthorPage })));
const DeployPage = lazy(() => import('../../pages/DeployPage').then((m) => ({ default: m.DeployPage })));
const KarafPage = lazy(() => import('../../pages/KarafPage').then((m) => ({ default: m.KarafPage })));
const GitAzurePage = lazy(() => import('../../pages/GitAzurePage').then((m) => ({ default: m.GitAzurePage })));
const RoutinesPage = lazy(() => import('../../pages/RoutinesPage').then((m) => ({ default: m.RoutinesPage })));
const DocsPage = lazy(() => import('../../pages/DocsPage').then((m) => ({ default: m.DocsPage })));
const SettingsPage = lazy(() => import('../../pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const HelpPage = lazy(() => import('../../pages/HelpPage').then((m) => ({ default: m.HelpPage })));
const LogsPage = lazy(() => import('../../pages/LogsPage').then((m) => ({ default: m.LogsPage })));
const ApmPage = lazy(() => import('../../pages/ApmPage').then((m) => ({ default: m.ApmPage })));
const IntegrationTracePage = lazy(() =>
  import('../../pages/IntegrationTracePage').then((m) => ({ default: m.IntegrationTracePage }))
);
const QualityPage = lazy(() => import('../../pages/QualityPage').then((m) => ({ default: m.QualityPage })));
const QualityRegressionPage = lazy(() =>
  import('../../pages/QualityRegressionPage').then((m) => ({ default: m.QualityRegressionPage }))
);
const QualityRunnersPage = lazy(() => import('../../pages/QualityRunnersPage').then((m) => ({ default: m.QualityRunnersPage })));
const QualityTautPage = lazy(() => import('../../pages/QualityTautPage').then((m) => ({ default: m.QualityTautPage })));
const EvidencePage = lazy(() => import('../../pages/EvidencePage').then((m) => ({ default: m.EvidencePage })));
const TestCompletePage = lazy(() => import('../../pages/TestCompletePage').then((m) => ({ default: m.TestCompletePage })));
const IssueRunPage = lazy(() => import('../../pages/IssueRunPage').then((m) => ({ default: m.IssueRunPage })));
const QaJiraZephyrPage = lazy(() => import('../../pages/QaJiraZephyrPage').then((m) => ({ default: m.QaJiraZephyrPage })));
const QualityScenariosPage = lazy(() =>
  import('../../pages/QualityScenariosPage').then((m) => ({ default: m.QualityScenariosPage }))
);
const IntegrationsPage = lazy(() => import('../../pages/IntegrationsPage').then((m) => ({ default: m.IntegrationsPage })));
const HttpClientPage = lazy(() => import('../../pages/HttpClientPage').then((m) => ({ default: m.HttpClientPage })));

const PageLoadingFallback: React.FC = () => (
  <div className="h-full w-full flex items-center justify-center">
    <RefreshCw className="w-6 h-6 text-primary animate-spin" />
  </div>
);

interface PageSlotProps {
  id: string;
  activeTab: string;
  visitedTabs: Set<string>;
  children: React.ReactNode;
}

// Páginas visitadas ficam montadas (só escondidas) para preservar estado entre abas.
const PageSlot: React.FC<PageSlotProps> = ({ id, activeTab, visitedTabs, children }) => {
  if (!visitedTabs.has(id)) return null;
  return <div className={`h-full w-full ${activeTab === id ? '' : 'hidden'}`}>{children}</div>;
};

export interface AppPageHostProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  visitedTabs: Set<string>;
  settingsVersion: number;
  services: ServiceStatus[];
  projects: GitProjectInfo[];
  isRefreshing: boolean;
  helpSearch: string;
  fetchServices: () => Promise<void>;
  fetchProjects: () => Promise<void>;
  navigateToHelp: (search?: string) => void;
  onSettingsSaved: () => void;
  onRestartTour: () => void;
  onResetPageTours: () => void;
}

export const AppPageHost: React.FC<AppPageHostProps> = ({
  activeTab,
  setActiveTab,
  visitedTabs,
  settingsVersion,
  services,
  projects,
  isRefreshing,
  helpSearch,
  fetchServices,
  fetchProjects,
  navigateToHelp,
  onSettingsSaved,
  onRestartTour,
  onResetPageTours
}) => {
  // Abre as Configurações já na aba do assunto de quem chamou, não na última aba visitada.
  const goSettings = (tab: SettingsTab) => {
    requestSettingsTab(tab);
    setActiveTab('settings');
  };
  // Karaf & OSGi e Deploy mandam para Rotinas → Serviços em vez de abrir a 801 numa janela própria
  useEffect(() => onRoutinesAreaRequested(() => setActiveTab('routines')), [setActiveTab]);
  const slot = { activeTab, visitedTabs };
  const [tdnRequest, setTdnRequest] = useState<TdnDocRequest | null>(null);
  const openTdnDoc = (issueKey: string) => {
    setTdnRequest({ issueKey });
    setActiveTab('docs');
  };

  return (
    <main className="flex-1 overflow-hidden bg-background relative">
      <Suspense fallback={<PageLoadingFallback />}>
        <PageSlot id="env" {...slot}>
          <EnvironmentPage
            services={services}
            onRefreshServices={fetchServices}
            onNavigateToSettings={goSettings}
            onNavigateToHelp={navigateToHelp}
            isActive={activeTab === 'env'}
            settingsVersion={settingsVersion}
          />
        </PageSlot>
        <PageSlot id="database" {...slot}>
          <DatabasePage
            settingsVersion={settingsVersion}
            onNavigateToSettings={() => goSettings('backup')}
            onNavigateToBackups={() => setActiveTab('db-backups')}
          />
        </PageSlot>
        <PageSlot id="db-backups" {...slot}>
          <BackupsPage
            isActive={activeTab === 'db-backups'}
            settingsVersion={settingsVersion}
            onNavigateToDatabase={() => setActiveTab('database')}
          />
        </PageSlot>
        <PageSlot id="containers" {...slot}>
          <ContainersPage isActive={activeTab === 'containers'} settingsVersion={settingsVersion} />
        </PageSlot>
        <PageSlot id="terminal-servers" {...slot}>
          <TerminalServersPage isActive={activeTab === 'terminal-servers'} />
        </PageSlot>
        <PageSlot id="winthor" {...slot}>
          <WinthorPage isActive={activeTab === 'winthor'} />
        </PageSlot>
        <PageSlot id="deploy" {...slot}>
          <DeployPage
            projects={projects}
            onNavigateToSettings={() => goSettings('karaf')}
            onNavigateToKaraf={() => setActiveTab('karaf')}
            settingsVersion={settingsVersion}
          />
        </PageSlot>
        <PageSlot id="karaf" {...slot}>
          <KarafPage projects={projects} />
        </PageSlot>
        <PageSlot id="git" {...slot}>
          <GitAzurePage
            projects={projects}
            onRefreshProjects={fetchProjects}
            isRefreshing={isRefreshing}
            onNavigateToSettings={() => goSettings('dirs')}
            settingsVersion={settingsVersion}
          />
        </PageSlot>
        <PageSlot id="routines" {...slot}>
          <RoutinesPage
            onNavigateToSettings={() => goSettings('routines')}
            onNavigateToEnv={() => setActiveTab('env')}
            settingsVersion={settingsVersion}
          />
        </PageSlot>
        <PageSlot id="docs" {...slot}>
          <DocsPage onNavigateToSettings={goSettings} settingsVersion={settingsVersion} tdnRequest={tdnRequest} />
        </PageSlot>
        <PageSlot id="http-client" {...slot}>
          <HttpClientPage
            onNavigateToSettings={() => goSettings('ai')}
            onNavigateToQaRegression={() => setActiveTab('quality-regression')}
            isActive={activeTab === 'http-client'}
            settingsVersion={settingsVersion}
          />
        </PageSlot>
        <PageSlot id="logs" {...slot}>
          <LogsPage
            onNavigateToSettings={() => goSettings('logs')}
            isActive={activeTab === 'logs'}
            settingsVersion={settingsVersion}
          />
        </PageSlot>
        <PageSlot id="apm" {...slot}>
          <ApmPage
            isActive={activeTab === 'apm'}
            onNavigateToSettings={() => goSettings('karaf')}
            onNavigateToDatabase={() => setActiveTab('database')}
          />
        </PageSlot>
        <PageSlot id="integration-trace" {...slot}>
          <IntegrationTracePage onNavigateToSettings={() => goSettings('integration')} settingsVersion={settingsVersion} />
        </PageSlot>
        <QualityValidationProvider>
          <PageSlot id="quality" {...slot}>
            <QualityPage
              isActive={activeTab === 'quality'}
              onNavigate={(tab) => setActiveTab(tab)}
              settingsVersion={settingsVersion}
            />
          </PageSlot>
          <PageSlot id="quality-regression" {...slot}>
            <QualityRegressionPage
              isActive={activeTab === 'quality-regression'}
              onNavigate={(tab) => setActiveTab(tab)}
              settingsVersion={settingsVersion}
            />
          </PageSlot>
          <PageSlot id="quality-runners" {...slot}>
            <QualityRunnersPage
              isActive={activeTab === 'quality-runners'}
              onNavigate={(tab) => setActiveTab(tab)}
              settingsVersion={settingsVersion}
            />
          </PageSlot>
          <PageSlot id="quality-taut" {...slot}>
            <QualityTautPage
              isActive={activeTab === 'quality-taut'}
              onNavigate={(tab) => setActiveTab(tab)}
              settingsVersion={settingsVersion}
            />
          </PageSlot>
          <PageSlot id="quality-scenarios" {...slot}>
            <QualityScenariosPage isActive={activeTab === 'quality-scenarios'} />
          </PageSlot>
        </QualityValidationProvider>
        <PageSlot id="quality-testcomplete" {...slot}>
          <TestCompletePage isActive={activeTab === 'quality-testcomplete'} settingsVersion={settingsVersion} />
        </PageSlot>
        <PageSlot id="issue-run" {...slot}>
          <IssueRunPage
            isActive={activeTab === 'issue-run'}
            onOpenAzureSettings={() => goSettings('azure')}
            onOpenTokenSettings={() => goSettings('tokens')}
            onGenerateTdnDoc={openTdnDoc}
            settingsVersion={settingsVersion}
          />
        </PageSlot>
        <PageSlot id="evidence" {...slot}>
          <EvidencePage isActive={activeTab === 'evidence'} onOpenTokenSettings={() => goSettings('tokens')} />
        </PageSlot>
        <PageSlot id="qa-jira-zephyr" {...slot}>
          <QaJiraZephyrPage
            isActive={activeTab === 'qa-jira-zephyr'}
            onOpenHelp={() => navigateToHelp(ZEPHYR_PUBLISH_QUESTION)}
            onOpenTokenSettings={() => goSettings('tokens')}
          />
        </PageSlot>
        <PageSlot id="integrations" {...slot}>
          <IntegrationsPage
            projects={projects}
            settingsVersion={settingsVersion}
            onNavigate={(tab) => setActiveTab(tab)}
            onNavigateToHelp={navigateToHelp}
          />
        </PageSlot>
        <PageSlot id="settings" {...slot}>
          <SettingsPage onSettingsSaved={onSettingsSaved} onNavigate={(tab) => setActiveTab(tab)} />
        </PageSlot>
        <PageSlot id="help" {...slot}>
          <HelpPage
            onNavigate={(tab) => setActiveTab(tab)}
            initialSearch={helpSearch}
            settingsVersion={settingsVersion}
            onRestartTour={onRestartTour}
            onResetPageTours={onResetPageTours}
          />
        </PageSlot>
      </Suspense>
    </main>
  );
};
