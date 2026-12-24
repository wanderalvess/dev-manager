import { useState, useMemo } from 'react';
import type { QaExecutionResult, QaRegressionTemplate } from '../../../../../shared/types';
import { api } from '../../../services/apiBridge';
import type { QaOutcome } from '../../../../../shared/qaRegressionOutcome';
import { showToast } from '../../../components/ToastHost';
import { useCopyToClipboard } from '../../useCopyToClipboard';
import {
  filterStepResults,
  buildJiraEvidenceClipboardText,
  generateMarkdownEvidence
} from '../../../utils/qaRegressionRendererUtils';
import { errorText } from '../../../utils/issueRunView';
import { computeInitialExpandedSteps, toggleStepId } from '../../../utils/qaRunnerUtils';

interface RunnerExecutionInputs {
  selectedTemplate: QaRegressionTemplate | null;
  selectedConnectionId: string;
  rawJson: string;
  variables: Record<string, string>;
  /** Binds que o QA removeu: vão nulos, para o exemplo do template não voltar no lugar. */
  removedVariables: string[];
}

export function useQaRunnerExecution({
  selectedTemplate,
  selectedConnectionId,
  rawJson,
  variables,
  removedVariables
}: RunnerExecutionInputs) {
  const inputsKey = JSON.stringify([selectedTemplate?.id, selectedConnectionId, rawJson, variables, removedVariables]);
  const [executedKey, setExecutedKey] = useState<string>('');
  const [issueKey, setIssueKey] = useState<string>('');
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [executionResult, setExecutionResult] = useState<QaExecutionResult | null>(null);
  const [expandedSteps, setExpandedSteps] = useState<Set<string>>(new Set());
  const [resultFilter, setResultFilter] = useState<'all' | QaOutcome>('all');
  const [resultSearch, setResultSearch] = useState<string>('');

  const { copy, copiedKey } = useCopyToClipboard(2000);

  const handleRunSuite = async () => {
    if (!selectedTemplate) {
      showToast('Escolha um template.', 'info');
      return;
    }
    if (!selectedConnectionId) {
      showToast('Escolha uma conexão Oracle.', 'info');
      return;
    }

    setIsRunning(true);
    setExecutionResult(null);
    setExecutedKey(inputsKey);

    try {
      if (api?.qaExecuteSuite) {
        const result = await api.qaExecuteSuite({
          templateId: selectedTemplate.id,
          connectionId: selectedConnectionId,
          rawJson: rawJson.trim() ? rawJson : undefined,
          variables: { ...variables, ...Object.fromEntries(removedVariables.map((key) => [key, ''])) }
        });

        setExecutionResult(result);
        setExpandedSteps(computeInitialExpandedSteps(result));

        if (result.success) {
          showToast(`Validação aprovada: ${result.totalAssertions} verificações.`, 'success');
        } else {
          const detail =
            result.totalAssertions === 0
              ? 'o template não tem verificações.'
              : `${result.failedAssertions} reprovadas e ${result.warningAssertions || 0} em alerta.`;
          showToast(`Validação não aprovada: ${detail}`, 'error');
        }
      }
    } catch (err) {
      showToast(`Não foi possível executar a validação: ${errorText(err)}`, 'error');
    } finally {
      setIsRunning(false);
    }
  };

  const toggleStepExpanded = (stepId: string) => {
    setExpandedSteps((prev) => toggleStepId(prev, stepId));
  };

  const expandAllSteps = () => {
    if (executionResult) {
      setExpandedSteps(new Set(executionResult.stepResults.map((s) => s.stepId)));
    }
  };

  const collapseAllSteps = () => {
    setExpandedSteps(new Set());
  };

  const handleCopyMarkdownReport = async () => {
    if (!executionResult) return;
    const md = generateMarkdownEvidence(executionResult, {
      issueKey: issueKey.trim() || undefined,
      includeSql: true
    });
    if (await copy(md, 'markdown-report')) showToast('Relatório em Markdown copiado.', 'success');
  };

  const handleCopyJiraMarkup = async () => {
    if (!executionResult) return;
    const markup = buildJiraEvidenceClipboardText(executionResult, issueKey.trim() || undefined);
    if (await copy(markup, 'jira-markup')) showToast('Tabela para o Jira copiada.', 'success');
  };

  const filteredSteps = useMemo(() => {
    if (!executionResult) return [];
    return filterStepResults(executionResult.stepResults, resultFilter, resultSearch);
  }, [executionResult, resultFilter, resultSearch]);

  return {
    issueKey,
    setIssueKey,
    isRunning,
    executionResult,
    /** Cenário, banco, payload ou binds mudaram depois da execução mostrada. */
    isResultOutdated: executionResult !== null && executedKey !== inputsKey,
    expandedSteps,
    resultFilter,
    setResultFilter,
    resultSearch,
    setResultSearch,
    filteredSteps,
    copy,
    copiedKey,
    handleRunSuite,
    toggleStepExpanded,
    expandAllSteps,
    collapseAllSteps,
    handleCopyMarkdownReport,
    handleCopyJiraMarkup
  };
}
