import React, { useMemo, useState } from 'react';
import { Monitor } from 'lucide-react';
import { QualityPageShell } from '../components/quality/page/QualityPageShell';
import { PickView } from '../components/testcomplete/pick/PickView';
import { FailureStepsDialog } from '../components/testcomplete/result/FailureStepsDialog';
import { ResultView } from '../components/testcomplete/result/ResultView';
import { ConnectionLinks } from '../components/testcomplete/settings/ConnectionLinks';
import { FieldNames } from '../components/testcomplete/settings/FieldNames';
import { ProjectFolders } from '../components/testcomplete/settings/ProjectFolders';
import { SuiteRoutines } from '../components/testcomplete/settings/SuiteRoutines';
import { RouteView } from '../components/testcomplete/steps/RouteView';
import { ScenarioList } from '../components/testcomplete/steps/ScenarioList';
import { ScenarioLoading, ScenarioView } from '../components/testcomplete/steps/ScenarioView';
import { TestCompleteTabs } from '../components/testcomplete/TestCompleteTabs';
import type { TestCompleteTab } from '../components/testcomplete/TestCompleteTabs';
import { usePageRefresh } from '../hooks/app/usePageRefresh';
import { useTestCompleteFromFailure } from '../hooks/testcomplete/useTestCompleteFromFailure';
import { useTestCompleteLibrary } from '../hooks/testcomplete/useTestCompleteLibrary';
import { useTestCompleteLogs } from '../hooks/testcomplete/useTestCompleteLogs';
import { useTestCompleteProjects } from '../hooks/testcomplete/useTestCompleteProjects';
import { useTestCompleteRoute } from '../hooks/testcomplete/useTestCompleteRoute';
import { useTestCompleteScenario } from '../hooks/testcomplete/useTestCompleteScenario';
import { EMPTY_LIBRARY_FILTERS } from '../utils/testCompleteLibraryView';
import { scenarioRows } from '../utils/testCompleteStepView';

/** No navegador o apiBridge marca a janela; no Electron o preload é o de verdade. */
const isWebBridge = () => !!(window as unknown as { __HUB_WEB_BRIDGE__?: boolean }).__HUB_WEB_BRIDGE__;

/** TestComplete: compara os logs da automação e mostra o passo a passo dos cenários. */
export const TestCompletePage: React.FC<{ isActive: boolean; settingsVersion: number }> = ({ isActive, settingsVersion }) => {
  const [tab, setTab] = useState<TestCompleteTab>('logs');
  const [filters, setFilters] = useState(EMPTY_LIBRARY_FILTERS);
  const logs = useTestCompleteLogs();
  const web = isWebBridge();
  const projects = useTestCompleteProjects(!web && isActive && tab !== 'logs', `${tab} ${settingsVersion}`);
  usePageRefresh('quality-testcomplete', () => (web ? undefined : projects.reload()));
  const scenario = useTestCompleteScenario();
  const library = useTestCompleteLibrary(projects.listings, !web && tab === 'steps');
  const route = useTestCompleteRoute();
  const failure = useTestCompleteFromFailure((row) => {
    setTab('steps');
    void scenario.open(row);
  });
  const rows = useMemo(() => scenarioRows(projects.listings ?? []), [projects.listings]);

  const steps = () => {
    const { row, detail, error } = scenario;
    if (!row && route.open) {
      return (
        <RouteView
          route={route}
          rows={rows}
          settings={projects.settings}
          hubConnections={projects.hubConnections}
          onRename={projects.setFieldName}
          onSaveValues={projects.saveValues}
        />
      );
    }
    if (!row) {
      return (
        <ScenarioList
          listings={projects.listings}
          rows={rows}
          library={library.entries}
          reading={library.reading}
          loading={projects.loading}
          filters={filters}
          onFiltersChange={setFilters}
          route={route}
          onOpen={scenario.open}
          onReload={projects.reload}
          onConfigure={() => setTab('settings')}
        />
      );
    }
    if (!detail) return <ScenarioLoading name={row.scenario.name} error={error} onBack={scenario.close} />;
    return (
      <ScenarioView
        detail={detail}
        settings={projects.settings}
        hubConnections={projects.hubConnections}
        onBack={scenario.close}
        onReload={() => scenario.open(row)}
        onRename={projects.setFieldName}
        onSaveValues={projects.saveValues}
      />
    );
  };

  const content = () => {
    if (web) {
      return (
        <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-4 text-sm text-foreground">
          <Monitor className="w-5 h-5 text-muted-foreground shrink-0" />
          <p>Esta tela funciona só no aplicativo instalado: os logs e os projetos ficam na sua máquina, e o Hub aberto no navegador não tem acesso a eles.</p>
        </div>
      );
    }
    if (tab === 'steps') return steps();
    if (tab === 'settings') {
      return (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_26rem] items-start">
          <div className="space-y-4 min-w-0">
            <ProjectFolders projects={projects.settings.projects} listings={projects.listings} onAdd={projects.addProject} onRemove={projects.removeProject} />
            <ConnectionLinks listings={projects.listings} links={projects.settings.links} hubConnections={projects.hubConnections} onLink={projects.setLink} />
          </div>
          <div className="space-y-4 min-w-0">
            <FieldNames names={projects.settings.fieldNames} onRemove={(target) => projects.setFieldName(target, '')} />
            <SuiteRoutines routines={projects.settings.suiteRoutines} onRemove={projects.forgetSuite} />
          </div>
        </div>
      );
    }
    return logs.result ? <ResultView {...logs.result} onBack={logs.closeResult} onSteps={failure.start} /> : <PickView logs={logs} />;
  };

  return (
    <QualityPageShell
      page="quality-testcomplete"
      description="Compare os logs .mht e veja o passo a passo dos cenários dos seus projetos."
      tabs={web ? undefined : <TestCompleteTabs tab={tab} onChange={setTab} />}
    >
      <div className="flex-1 min-h-0 overflow-y-auto">{content()}</div>
      <FailureStepsDialog finder={failure} onConfigure={() => setTab('settings')} />
    </QualityPageShell>
  );
};
