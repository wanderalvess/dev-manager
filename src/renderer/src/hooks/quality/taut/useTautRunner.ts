import { useState, useEffect, useMemo } from 'react';
import type { TestExecutionResult } from '../../../../../shared/types';
import { api } from '../../../services/apiBridge';
import { showToast } from '../../../components/ToastHost';
import { requestConfirm } from '../../../components/ui/confirmService';
import { errorText } from '../../../utils/issueRunView';
import { buildEffectiveTagsString, toggleTautTag } from '../../../utils/tautPanelUtils';

export function useTautRunner() {
  const [selectedTags, setSelectedTags] = useState<string[]>(['esteira', '-develop']);
  const [customTagInput, setCustomTagInput] = useState<string>('');
  const [customSpecInput, setCustomSpecInput] = useState<string>('');
  const [apiUrlMode, setApiUrlMode] = useState<'v39' | 'legacy'>('v39');
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [activeOutput, setActiveOutput] = useState<string>('');
  const [lastExecutionResult, setLastExecutionResult] = useState<TestExecutionResult | null>(null);

  // Listener para chunks de console em tempo real
  useEffect(() => {
    if (api.onTautChunk) {
      const unsub = api.onTautChunk((data) => {
        setActiveOutput((prev) => prev + data.chunk);
      });
      return () => {
        unsub?.();
      };
    }
  }, []);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) => toggleTautTag(prev, tag));
  };

  // Monta a string final de tags para o Cypress
  const effectiveTagsString = useMemo(
    () => buildEffectiveTagsString(selectedTags, customTagInput),
    [selectedTags, customTagInput]
  );

  // Disparo de Testes Headless
  const handleRunTests = async () => {
    if (isRunning) return;
    setIsRunning(true);
    setActiveOutput('');
    setLastExecutionResult(null);

    try {
      if (api.tautRunTests) {
        const res = await api.tautRunTests({
          tags: effectiveTagsString || undefined,
          spec: customSpecInput.trim() || undefined,
          apiUrlMode,
          openInteractive: false
        });
        setLastExecutionResult(res);
        if (res.status === 'passed') {
          showToast(`Testes aprovados: ${res.passedCount}.`, 'success');
        } else if (res.status === 'no_tests') {
          showToast(`${res.summaryMessage ?? 'Nenhum teste foi executado.'} Confira o filtro de tags e o spec.`, 'error');
        } else if (res.status === 'aborted') {
          showToast('Execução interrompida.', 'info');
        } else {
          showToast(`${res.failedCount} de ${res.totalTests} teste(s) com falha.`, 'error');
        }
      }
    } catch (err) {
      showToast(`Não foi possível rodar os testes: ${errorText(err)}`, 'error');
    } finally {
      setIsRunning(false);
    }
  };

  // Abrir Cypress com interface gráfica (cy:open)
  const handleOpenInteractive = async () => {
    if (isRunning) return;
    setIsRunning(true);
    setActiveOutput('');
    setLastExecutionResult(null);
    try {
      showToast('Abrindo o Cypress...', 'info');
      // Sessão interativa não gera contagem de testes: só interessa se abriu
      const res = await api.tautRunTests({ apiUrlMode, openInteractive: true });
      if (res.status === 'failed') {
        showToast(`O Cypress não abriu ou fechou com erro. ${res.summaryMessage ?? 'Veja a saída no console.'}`, 'error');
      } else if (res.status === 'aborted') {
        showToast('Cypress encerrado.', 'info');
      }
    } catch (err) {
      showToast(`Não foi possível abrir o Cypress: ${errorText(err)}`, 'error');
    } finally {
      setIsRunning(false);
    }
  };

  // Abortar execução
  const handleAbort = async () => {
    const confirmed = await requestConfirm({
      title: 'Parar o Cypress?',
      message: 'O Cypress é encerrado agora e os testes que faltam não rodam.',
      confirmLabel: 'Parar',
      cancelLabel: 'Continuar rodando',
      tone: 'warning'
    });
    if (!confirmed) return;
    try {
      await api.tautAbortTests();
      showToast('Parando o Cypress...', 'info');
    } catch (err) {
      showToast(`Não foi possível parar o Cypress: ${errorText(err)}`, 'error');
    }
  };

  return {
    selectedTags,
    customSpecInput,
    setCustomSpecInput,
    customTagInput,
    setCustomTagInput,
    apiUrlMode,
    setApiUrlMode,
    isRunning,
    activeOutput,
    setActiveOutput,
    lastExecutionResult,
    effectiveTagsString,
    toggleTag,
    handleRunTests,
    handleOpenInteractive,
    handleAbort
  };
}
