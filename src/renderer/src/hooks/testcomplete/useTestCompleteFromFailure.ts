import { useRef, useState } from 'react';
import { readTestCompleteSettings } from '../../../../shared/testCompleteSettings';
import type { TestCompleteScenario } from '../../../../shared/testCompleteTypes';
import { errorText } from '../../utils/issueRunView';
import { matchScenarios, savedRoutine, suggestRoutine } from '../../utils/testCompleteFailureMatch';
import { scenarioRows, type ScenarioRow } from '../../utils/testCompleteStepView';

export type FailureSteps =
  | { stage: 'loading' }
  | { stage: 'error'; message: string }
  | { stage: 'no-projects' }
  | { stage: 'routine'; routines: string[]; suggestion: string }
  | { stage: 'choose'; matches: ScenarioRow[] }
  | { stage: 'not-found'; routine: string };

export interface FailureRequest {
  scenario: TestCompleteScenario;
  suite: string;
}

/** "Ver passo a passo" de uma falha: acha a rotina da suíte e o cenário, perguntando só o que não souber. */
export function useTestCompleteFromFailure(onFound: (row: ScenarioRow) => void) {
  const [request, setRequest] = useState<FailureRequest | null>(null);
  const [state, setState] = useState<FailureSteps>({ stage: 'loading' });
  const rows = useRef<ScenarioRow[]>([]);
  const turn = useRef(0);

  const close = () => {
    turn.current++;
    setRequest(null);
  };

  const pick = (row: ScenarioRow) => {
    close();
    onFound(row);
  };

  const find = (target: FailureRequest, routine: string) => {
    const matches = matchScenarios(rows.current.filter((row) => row.routine === routine), target.scenario.name, target.scenario.areas);
    if (matches.length === 1) pick(matches[0]);
    else setState(matches.length > 1 ? { stage: 'choose', matches } : { stage: 'not-found', routine });
  };

  const askRoutine = (target: FailureRequest) => {
    const routines = [...new Set(rows.current.map((row) => row.routine))];
    setState({ stage: 'routine', routines, suggestion: suggestRoutine(rows.current, target.suite, target.scenario.name, target.scenario.areas) });
  };

  const start = async (scenario: TestCompleteScenario, suite: string) => {
    const mine = ++turn.current;
    const target = { scenario, suite };
    setRequest(target);
    setState({ stage: 'loading' });
    try {
      const [listings, settings] = await Promise.all([window.electronAPI.testCompleteListScenarios(), window.electronAPI.getSettings()]);
      if (mine !== turn.current) return;
      rows.current = scenarioRows(listings);
      if (rows.current.length === 0) return setState({ stage: 'no-projects' });
      const known = savedRoutine(readTestCompleteSettings(settings.testComplete).suiteRoutines, suite, rows.current);
      if (known) find(target, known);
      else askRoutine(target);
    } catch (err) {
      if (mine === turn.current) setState({ stage: 'error', message: errorText(err) });
    }
  };

  /** Guarda a resposta para a suíte antes de procurar o cenário. */
  const confirm = async (routine: string) => {
    if (!request) return;
    const mine = turn.current;
    try {
      const settings = readTestCompleteSettings((await window.electronAPI.getSettings()).testComplete);
      if (request.suite) {
        await window.electronAPI.saveSettings({ testComplete: { ...settings, suiteRoutines: { ...settings.suiteRoutines, [request.suite]: routine } } });
      }
      if (mine === turn.current) find(request, routine);
    } catch (err) {
      if (mine === turn.current) setState({ stage: 'error', message: errorText(err) });
    }
  };

  return { request, state, start, confirm, pick, close, changeRoutine: () => request && askRoutine(request) };
}
