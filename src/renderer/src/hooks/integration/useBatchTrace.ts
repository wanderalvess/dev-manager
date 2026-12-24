import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_TRACE_LOOKBACK_MINUTES,
  type IntegrationFlowDefinition,
  type IntegrationTraceListItem,
  type IntegrationTraceResult
} from '../../../../shared/integrationTypes';
import { validateBatchRequest } from '../../../../shared/integrationBatchRequest';
import { requestConfirm } from '../../components/ui/confirmService';
import { showToast } from '../../components/ToastHost';
import { copyText } from '../../utils/clipboard';

/** Rastreio parcial de um lote: formulário, execução, resultado atual e histórico em arquivo. */
export function useBatchTrace(settingsVersion?: number) {
  const [flows, setFlows] = useState<IntegrationFlowDefinition[]>([]);
  const [flowsLoaded, setFlowsLoaded] = useState(false);
  const [flowsError, setFlowsError] = useState<string | null>(null);
  const [history, setHistory] = useState<IntegrationTraceListItem[]>([]);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [current, setCurrent] = useState<IntegrationTraceResult | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flowId, setFlowId] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [lookbackMinutes, setLookbackMinutes] = useState(DEFAULT_TRACE_LOOKBACK_MINUTES);
  const [branchId, setBranchId] = useState('');

  const reloadHistory = useCallback(async () => {
    try {
      setHistory((await window.electronAPI?.integrationListTraces?.()) ?? []);
      setHistoryError(null);
    } catch (err) {
      setHistoryError((err as Error)?.message || 'Sem resposta do Hub.');
    }
  }, []);

  const reloadFlows = useCallback(async () => {
    try {
      const list = (await window.electronAPI?.integrationListFlows?.()) ?? [];
      setFlows(list);
      // Mantém a escolha enquanto o fluxo existir; senão cai no primeiro
      setFlowId((previous) => (list.some((flow) => flow.id === previous) ? previous : (list[0]?.id ?? '')));
      setFlowsError(null);
      setFlowsLoaded(true);
    } catch (err) {
      setFlowsError((err as Error)?.message || 'Sem resposta do Hub.');
    }
  }, []);

  useEffect(() => {
    void reloadFlows();
    void reloadHistory();
  }, [settingsVersion, reloadFlows, reloadHistory]);

  const run = useCallback(async () => {
    const validation = validateBatchRequest({ flowId, batchNumber, lookbackMinutes, branchId });
    if (!validation.ok) {
      setError(validation.error);
      return;
    }
    const trace = window.electronAPI?.integrationTraceBatch;
    if (!trace) {
      setError('O rastreio de lote não está disponível neste ambiente.');
      return;
    }
    setRunning(true);
    setError(null);
    try {
      const response = await trace(validation.value);
      if (response.success) {
        setCurrent(response.trace);
        void reloadHistory();
      } else {
        setError(response.error);
      }
    } catch (err) {
      setError((err as Error)?.message || 'Não foi possível rastrear o lote.');
    } finally {
      setRunning(false);
    }
  }, [flowId, batchNumber, lookbackMinutes, branchId, reloadHistory]);

  const open = useCallback(async (id: string) => {
    const trace = await window.electronAPI?.integrationGetTrace?.(id);
    if (trace) {
      setCurrent(trace);
      setError(null);
    } else {
      showToast('Esse rastreio não está mais no histórico.', 'error');
      void reloadHistory();
    }
  }, [reloadHistory]);

  const remove = useCallback(async (id: string) => {
    const batch = history.find((item) => item.id === id)?.batchNumber;
    const confirmed = await requestConfirm({
      title: batch ? `Apagar o rastreio do lote ${batch}?` : 'Apagar o rastreio?',
      message: 'Ele sai do histórico desta máquina e não dá para recuperar. O lote no PDVSync não muda.',
      confirmLabel: 'Apagar rastreio',
      tone: 'danger'
    });
    if (!confirmed) return;
    try {
      await window.electronAPI?.integrationDeleteTrace?.(id);
      setCurrent((trace) => (trace?.id === id ? null : trace));
    } catch (err) {
      showToast(`Não foi possível apagar o rastreio: ${(err as Error)?.message || err}`, 'error');
    }
    void reloadHistory();
  }, [history, reloadHistory]);

  const copyReport = useCallback(async () => {
    if (!current) return;
    if (await copyText(current.evidenceMarkdown)) showToast('Relatório copiado para colar no Jira.', 'success');
    else showToast('Não foi possível copiar o relatório.', 'error');
  }, [current]);

  return {
    flows, flowsLoaded, flowsError, reloadFlows, history, historyError, current, running, error,
    form: { flowId, batchNumber, lookbackMinutes, branchId, setFlowId, setBatchNumber, setLookbackMinutes, setBranchId },
    run, open, remove, copyReport,
    // Usados pelo modo ao vivo: a reconsulta troca o rastreio atual e o resumo dele no histórico
    replaceCurrent: setCurrent, reloadHistory
  };
}
