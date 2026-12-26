import { useState } from 'react';
import type { DatabaseConnectionConfig, ExplainPlanResult } from '../../../../shared/types';
import { showToast } from '../../components/ToastHost';

/** Plano de execução do comando; `onStart` leva a tela para a aba dele. */
export function useExplainPlan(activeConnection: DatabaseConnectionConfig | null, sql: string, onStart: () => void) {
  const [isExplaining, setIsExplaining] = useState<boolean>(false);
  const [explainResult, setExplainResult] = useState<ExplainPlanResult | null>(null);

  const handleExplainPlan = async (customSql?: string) => {
    const statement = customSql ?? sql;
    if (!activeConnection) {
      showToast('Selecione ou crie uma conexão antes de gerar o Explain Plan.', 'info');
      return;
    }
    if (!statement.trim()) return;

    setIsExplaining(true);
    onStart();
    try {
      setExplainResult(await window.electronAPI.explainDbPlan(activeConnection, statement));
    } catch (err) {
      const error = (err instanceof Error && err.message) || 'Erro inesperado ao gerar Explain Plan.';
      setExplainResult({ success: false, planLines: [], executionTimeMs: 0, error });
    } finally {
      setIsExplaining(false);
    }
  };

  return { isExplaining, explainResult, handleExplainPlan };
}
