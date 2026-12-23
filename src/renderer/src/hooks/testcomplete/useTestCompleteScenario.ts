import { useRef, useState } from 'react';
import type { TestCompleteScenarioDetail } from '../../../../shared/testCompleteProjectTypes';
import { errorText } from '../../utils/issueRunView';
import type { ScenarioRow } from '../../utils/testCompleteStepView';

/** O cenário aberto. Cada abertura lê os arquivos de novo. */
export function useTestCompleteScenario() {
  const [row, setRow] = useState<ScenarioRow | null>(null);
  const [detail, setDetail] = useState<TestCompleteScenarioDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const request = useRef(0);

  const open = async (next: ScenarioRow) => {
    const mine = ++request.current;
    setRow(next);
    setDetail(null);
    setError(null);
    try {
      const found = await window.electronAPI.testCompleteReadScenario(next.projectId, next.scenario.id);
      if (mine === request.current) setDetail(found);
    } catch (err) {
      if (mine === request.current) setError(errorText(err));
    }
  };

  const close = () => {
    request.current++;
    setRow(null);
    setDetail(null);
    setError(null);
  };

  return { row, detail, error, open, close };
}
