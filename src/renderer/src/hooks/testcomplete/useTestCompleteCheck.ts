import { useState } from 'react';
import { checkSql, isFirebird, linkKey, type TestCompleteCheckResult } from '../../../../shared/testCompleteCheck';
import type { TestCompleteScenarioDetail } from '../../../../shared/testCompleteProjectTypes';
import type { TestCompleteStep } from '../../../../shared/testCompleteStepTypes';
import { errorText } from '../../utils/issueRunView';

/** O que o "Rodar e comparar" precisa saber das conexões do Hub. */
export interface HubConnection {
  id: string;
  name: string;
  readOnly: boolean;
  production: boolean;
}

export interface CheckState {
  /** Por que o botão está desativado; null quando pode rodar. */
  blocked: string | null;
  target: HubConnection | null;
  running: boolean;
  error: string | null;
  /** Só enquanto o SQL continua o mesmo que rodou. */
  result: TestCompleteCheckResult | null;
  run: () => void;
}

/** null: a consulta não é de conferência, não tem com o que comparar, ou é de um banco em que o Hub não conecta. */
export type CheckRunner = (step: TestCompleteStep, queryIndex: number) => CheckState | null;

interface Props {
  detail: TestCompleteScenarioDetail;
  values: ReadonlyMap<string, string>;
  links: Record<string, string>;
  hubConnections: HubConnection[];
}

type Run = { running: boolean; error: string | null; result: TestCompleteCheckResult | null };

export function useTestCompleteCheck({ detail, values, links, hubConnections }: Props): CheckRunner {
  const [runs, setRuns] = useState<Record<string, Run>>({});

  const run = async (key: string, step: number, query: number) => {
    const set = (next: Run) => setRuns((all) => ({ ...all, [key]: next }));
    set({ running: true, error: null, result: null });
    try {
      const result = await window.electronAPI.testCompleteRunCheck({
        projectId: detail.projectId,
        scenarioId: detail.scenario.id,
        step,
        query,
        values: Object.fromEntries(values)
      });
      set({ running: false, error: null, result });
    } catch (err) {
      set({ running: false, error: errorText(err), result: null });
    }
  };

  return (step, queryIndex) => {
    const query = step.queries[queryIndex];
    if (step.kind !== 'check' || !query || query.changesData || !step.expected.some((t) => !t.problem && t.rows.length > 0)) return null;
    const project = detail.connections.find((c) => c.name.toLowerCase() === query.connection.toLowerCase());
    if (project && isFirebird(project.database)) return null;

    const key = `${step.number}:${queryIndex}`;
    const ready = checkSql(query.sql, values);
    const target = hubConnections.find((c) => c.id === links[linkKey(detail.projectId, query.connection)]) ?? null;
    const unlinked = target ? null : `Ligue o banco “${query.connection}” a uma conexão do Hub em Configurações.`;
    const current = runs[key];
    return {
      blocked: ready.error ?? unlinked,
      target,
      running: current?.running ?? false,
      error: current?.error ?? null,
      result: current?.result && current.result.sql === ready.sql ? current.result : null,
      run: () => void run(key, step.number, queryIndex)
    };
  };
}
