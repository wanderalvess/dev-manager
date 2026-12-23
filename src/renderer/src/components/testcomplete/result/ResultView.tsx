import React, { useMemo, useRef, useState } from 'react';
import { ArrowLeft, Download, Info } from 'lucide-react';
import { analyzeFailureCauses, DEFAULT_AREA_LEVELS, findConcentration, groupByArea } from '../../../../../shared/testCompleteAnalysis';
import { distinctSuites } from '../../../../../shared/testCompleteCompare';
import type { TestCompleteResult, TestCompleteScenario } from '../../../../../shared/testCompleteTypes';
import { formatStart, plural } from '../../../../../shared/testCompleteText';
import { AREA_LEVEL_OPTIONS, filterFailures, folderOf, NO_FILTER, type FailureFilter } from '../../../utils/testCompleteView';
import { BUTTON_CLASS } from '../Section';
import { ExportDialog } from '../export/ExportDialog';
import { SuiteWarning } from '../pick/PickView';
import { AreasPanel } from './AreasPanel';
import { CombinationsPanel, DivergentFieldsPanel, OtherErrorsPanel } from './CausesPanel';
import { ChangesPanel } from './ChangesPanel';
import { ConcentrationPanel } from './ConcentrationPanel';
import { FailuresPanel } from './FailuresPanel';
import { RunsPanel } from './RunsPanel';
import { SummaryCards } from './SummaryCards';

const LEVELS_KEY = 'devManager:testcomplete:areaLevels';

function readLevels(): number {
  try {
    const stored = Number(window.localStorage.getItem(LEVELS_KEY));
    return (AREA_LEVEL_OPTIONS as readonly number[]).includes(stored) ? stored : DEFAULT_AREA_LEVELS;
  } catch {
    return DEFAULT_AREA_LEVELS;
  }
}

type Props = TestCompleteResult & { onBack: () => void; onSteps: (scenario: TestCompleteScenario, suite: string) => void };

export const ResultView: React.FC<Props> = ({ runs, logs, onBack, onSteps }) => {
  const [levels, setLevels] = useState(readLevels);
  const [filter, setFilter] = useState<FailureFilter>(NO_FILTER);
  const [exporting, setExporting] = useState(false);
  const failuresRef = useRef<HTMLDivElement>(null);
  const run = runs[runs.length - 1];
  const causes = useMemo(() => analyzeFailureCauses(run), [run]);
  const areas = useMemo(() => groupByArea(run.scenarios, levels), [run, levels]);
  const concentration = useMemo(() => findConcentration(run, levels), [run, levels]);
  const shown = useMemo(() => filterFailures(run, filter, levels), [run, filter, levels]);

  const changeLevels = (value: number) => {
    setLevels(value);
    // O recorte por área guarda nomes do nível antigo, que deixam de existir.
    if (filter.areas) setFilter({ ...NO_FILTER, text: filter.text });
    try {
      window.localStorage.setItem(LEVELS_KEY, String(value));
    } catch {
      // Sem armazenamento local: a preferência só não é lembrada
    }
  };
  const select = (selection: Omit<FailureFilter, 'text'>) => {
    setFilter({ ...selection, text: '' });
    failuresRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Na comparação, "O que mudou" ocupa a coluna da direita; as combinações vão para a esquerda, para não sobrar um vão.
  const combinations = causes.failures > 0 && <CombinationsPanel causes={causes} onSelect={select} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={onBack} className={BUTTON_CLASS}>
          <ArrowLeft className="w-3.5 h-3.5" /> Escolher outros logs
        </button>
        <div className="min-w-0 mr-auto">
          <h2 className="text-base font-semibold text-foreground break-words">{run.suite || 'Suíte sem nome'}</h2>
          <p className="text-xs text-muted-foreground">
            {runs.length > 1 ? `${runs.length} execuções · os painéis mostram a última, de ${formatStart(run.startedAt)}` : `Execução de ${formatStart(run.startedAt)}`}
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs text-muted-foreground" title="Quantos níveis da árvore do log formam uma área">
          Níveis da área
          <select value={levels} onChange={(e) => changeLevels(Number(e.target.value))} className="h-8 px-2 rounded-[8px] border border-input bg-background text-foreground">
            {AREA_LEVEL_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
        </label>
        <button type="button" onClick={() => setExporting(true)} className={BUTTON_CLASS}>
          <Download className="w-3.5 h-3.5" /> Exportar
        </button>
      </div>
      {exporting && <ExportDialog runs={runs} areaLevels={levels} logsFolder={folderOf(logs[logs.length - 1].filePath)} onClose={() => setExporting(false)} />}

      <SuiteWarning suites={distinctSuites(runs)} />
      {run.scenariosWithoutDetail > 0 && (
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-foreground">
          <Info className="w-3.5 h-3.5 text-warning shrink-0 mt-px" />
          <span>
            {plural(run.scenariosWithoutDetail, 'cenário veio', 'cenários vieram')} sem o detalhe no arquivo, então a causa da falha deles não aparece. O log pode estar incompleto: exporte de novo se precisar dela.
          </span>
        </p>
      )}

      {run.scenarios.length === 0 ? (
        <>
          <p className="rounded-xl border border-border bg-card p-6 text-sm text-foreground">
            Este log não tem nenhum cenário com log de teste próprio. Confira se a suíte chegou a rodar e se o log exportado é o da suíte inteira.
          </p>
          <RunsPanel runs={runs} logs={logs} />
        </>
      ) : (
        <>
          <SummaryCards run={run} previous={runs[runs.length - 2]} />
          {runs.length > 1 && <RunsPanel runs={runs} logs={logs} />}
          <div className="grid gap-4 xl:grid-cols-2 items-start">
            <div className="space-y-4 min-w-0">
              <AreasPanel areas={areas} startedAt={run.startedAt} onSelect={(area) => select({ label: `Área: ${area}`, areas: [area] })} />
              {causes.failures > 0 && <DivergentFieldsPanel causes={causes} onSelect={select} />}
              {runs.length > 1 && combinations}
            </div>
            <div className="space-y-4 min-w-0">
              {causes.failures > 0 && <ConcentrationPanel concentration={concentration} onSelect={select} />}
              {runs.length > 1 && <ChangesPanel key={runs.length} runs={runs} />}
              {runs.length === 1 && combinations}
              <OtherErrorsPanel causes={causes} />
            </div>
          </div>
          <div ref={failuresRef} className="scroll-mt-4">
            {causes.failures > 0 ? (
              <FailuresPanel
                scenarios={shown}
                total={causes.failures}
                levels={levels}
                filter={filter}
                onText={(text) => setFilter({ ...filter, text })}
                onClearSelection={() => setFilter({ ...NO_FILTER, text: filter.text })}
                onSteps={(scenario) => onSteps(scenario, run.suite)}
              />
            ) : (
              <p className="rounded-xl border border-border bg-card p-4 text-sm text-foreground">Nenhuma falha nesta execução.</p>
            )}
          </div>
          {runs.length === 1 && <RunsPanel runs={runs} logs={logs} />}
        </>
      )}
    </div>
  );
};
