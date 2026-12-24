import { useState, useEffect, useCallback } from 'react';
import type { TestRunnerConfig, TestExecutionResult, TestRunnerPreset } from '../../../../../shared/types';
import { api } from '../../../services/apiBridge';
import { showToast } from '../../../components/ToastHost';
import { requestConfirm } from '../../../components/ui/confirmService';
import { errorText } from '../../../utils/issueRunView';
import {
  createEmptyRunner,
  presetToRunner,
  getExecutionToast,
  buildExecutionStartMessage
} from '../../../utils/testRunnersUtils';

export type TestRunnersRightTab = 'console' | 'history';

export function useTestRunners() {
  const [runners, setRunners] = useState<TestRunnerConfig[]>([]);
  const [history, setHistory] = useState<TestExecutionResult[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Execução desta sessão. O log aberto do histórico fica à parte: os trechos ao vivo nunca se misturam com ele
  const [runningRunnerId, setRunningRunnerId] = useState<string | null>(null);
  const [liveOutput, setLiveOutput] = useState<string>('');
  const [liveResult, setLiveResult] = useState<TestExecutionResult | null>(null);
  const [viewedHistory, setViewedHistory] = useState<TestExecutionResult | null>(null);

  const [activeRightTab, setActiveRightTab] = useState<TestRunnersRightTab>('console');

  const [isEditorModalOpen, setIsEditorModalOpen] = useState<boolean>(false);
  const [editingRunner, setEditingRunner] = useState<Partial<TestRunnerConfig>>(createEmptyRunner());

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [list, hist] = await Promise.all([api.testRunnerList(), api.testRunnerGetHistory()]);
      setRunners(list || []);
      setHistory(hist || []);
      setLoadError(null);
    } catch (err) {
      setLoadError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Streaming de chunk de output via WebSocket / IPC
  useEffect(() => {
    if (api.onTestRunnerChunk) {
      const unsub = api.onTestRunnerChunk((data) => {
        setLiveOutput((prev) => prev + data.chunk);
      });
      return () => {
        if (unsub) unsub();
      };
    }
    return undefined;
  }, []);

  const handleExecute = async (runner: TestRunnerConfig) => {
    if (runningRunnerId) {
      showToast('Já existe uma execução em andamento.', 'info');
      return;
    }

    setRunningRunnerId(runner.id);
    setLiveOutput(buildExecutionStartMessage(runner));
    setLiveResult(null);
    setViewedHistory(null);
    setActiveRightTab('console');

    try {
      const result = await api.testRunnerExecute(runner.id);
      setLiveResult(result);
      const toast = getExecutionToast(runner.name, result);
      showToast(toast.message, toast.kind);
    } catch (err) {
      showToast(`Erro ao executar o runner: ${errorText(err)}`, 'error');
      setLiveOutput((prev) => prev + `\n\nErro: ${errorText(err)}\n`);
    } finally {
      setRunningRunnerId(null);
    }

    try {
      setHistory((await api.testRunnerGetHistory()) || []);
    } catch (err) {
      showToast(`Não foi possível atualizar o histórico: ${errorText(err)}`, 'error');
    }
  };

  const handleAbort = async () => {
    const name = runners.find((r) => r.id === runningRunnerId)?.name ?? 'Runner';
    const confirmed = await requestConfirm({
      title: 'Interromper a execução?',
      message: `"${name}" é encerrado agora e os testes que faltam não rodam.`,
      confirmLabel: 'Interromper',
      cancelLabel: 'Continuar rodando',
      tone: 'warning'
    });
    if (!confirmed) return;
    try {
      await api.testRunnerAbort();
      showToast('Interrompendo a execução...', 'info');
    } catch (err) {
      showToast(`Não foi possível interromper: ${errorText(err)}`, 'error');
    }
  };

  const openNewRunner = () => {
    setEditingRunner(createEmptyRunner());
    setIsEditorModalOpen(true);
  };

  const openEditRunner = (runner: TestRunnerConfig) => {
    setEditingRunner(runner);
    setIsEditorModalOpen(true);
  };

  const closeEditor = useCallback(() => setIsEditorModalOpen(false), []);

  const handleAddPreset = (preset: TestRunnerPreset) => {
    setEditingRunner(presetToRunner(preset));
    setIsEditorModalOpen(true);
  };

  const handleSaveRunner = async () => {
    if (!editingRunner.name?.trim()) {
      showToast('Informe o nome do runner.', 'error');
      return;
    }
    if (!editingRunner.workingDir?.trim()) {
      showToast('Informe a pasta do projeto.', 'error');
      return;
    }

    try {
      await api.testRunnerSave(editingRunner);
      showToast('Runner salvo.', 'success');
      setIsEditorModalOpen(false);
      void loadData();
    } catch (err) {
      showToast(`Erro ao salvar o runner: ${errorText(err)}`, 'error');
    }
  };

  const handleDeleteRunner = async (id: string, name: string) => {
    const confirmed = await requestConfirm({
      title: 'Excluir runner?',
      message: `"${name}" sai da lista. As execuções dele continuam no histórico.`,
      confirmLabel: 'Excluir',
      tone: 'danger'
    });
    if (!confirmed) return;

    try {
      await api.testRunnerDelete(id);
      showToast(`Runner "${name}" excluído.`, 'info');
      void loadData();
    } catch (err) {
      showToast(`Erro ao excluir: ${errorText(err)}`, 'error');
    }
  };

  const handleClearHistory = async () => {
    const confirmed = await requestConfirm({
      title: 'Limpar histórico?',
      message: `${history.length} execução(ões), do TAUT e dos Test Runners, serão apagadas com a saída de cada uma. Não dá para desfazer.`,
      confirmLabel: 'Limpar',
      tone: 'danger'
    });
    if (!confirmed) return;
    try {
      await api.testRunnerClearHistory();
      setHistory([]);
      setViewedHistory(null);
      showToast('Histórico limpo.', 'info');
    } catch (err) {
      showToast(`Erro ao limpar o histórico: ${errorText(err)}`, 'error');
    }
  };

  const clearConsole = () => {
    setLiveOutput('');
    if (!runningRunnerId) setLiveResult(null);
  };

  const viewHistoryLog = (item: TestExecutionResult) => {
    setViewedHistory(item);
    setActiveRightTab('console');
  };

  const backToLive = () => setViewedHistory(null);

  return {
    runners,
    history,
    loading,
    loadError,
    loadData,
    runningRunnerId,
    liveOutput,
    liveResult,
    viewedHistory,
    backToLive,
    activeRightTab,
    setActiveRightTab,
    isEditorModalOpen,
    editingRunner,
    setEditingRunner,
    handleExecute,
    handleAbort,
    openNewRunner,
    openEditRunner,
    closeEditor,
    handleAddPreset,
    handleSaveRunner,
    handleDeleteRunner,
    handleClearHistory,
    clearConsole,
    viewHistoryLog
  };
}
