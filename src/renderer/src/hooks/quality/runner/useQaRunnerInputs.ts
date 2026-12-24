import type React from 'react';
import { useState, useEffect, useMemo, useCallback } from 'react';
import type { AppSettings, QaRegressionTemplate } from '../../../../../shared/types';
import { api } from '../../../services/apiBridge';
import { showToast } from '../../../components/ToastHost';
import { errorText } from '../../../utils/issueRunView';
import {
  mergeVariableEdits,
  onlyOracleConnections,
  resolveConnectionId,
  resolveRunnerVariables,
  variablesFromPayload,
  type VariableEdits
} from '../../../utils/qaRunnerUtils';

interface QaRunnerInputsOptions {
  settings: AppSettings | null;
  templatesVersion: number;
  /** Guardado na página: o gerenciador de templates também escolhe. */
  selectedTemplateId: string;
  onSelectTemplate: (id: string) => void;
}

const mappedMessage = (count: number) => `${count} ${count === 1 ? 'variável preenchida' : 'variáveis preenchidas'} com o payload.`;

export function useQaRunnerInputs({ settings, templatesVersion, selectedTemplateId, onSelectTemplate }: QaRunnerInputsOptions) {
  const [templates, setTemplates] = useState<QaRegressionTemplate[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(true);
  const [templatesError, setTemplatesError] = useState<string | null>(null);
  const [chosenConnectionId, setSelectedConnectionId] = useState<string>('');
  const [rawJson, setRawJson] = useState<string>('');
  const [edits, setEdits] = useState<VariableEdits>({});

  const oracleConnections = useMemo(() => onlyOracleConnections(settings?.databaseConnections), [settings]);
  const selectedConnectionId = resolveConnectionId(oracleConnections, chosenConnectionId);

  const loadTemplates = useCallback(async () => {
    setTemplatesLoading(true);
    try {
      setTemplates((await api.qaListTemplates()) || []);
      setTemplatesError(null);
    } catch (err) {
      setTemplatesError(errorText(err));
    } finally {
      setTemplatesLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTemplates();
  }, [loadTemplates, templatesVersion]);

  // Mantém o escolhido; sem escolha, ou se ele foi excluído, usa o primeiro
  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId) ?? templates[0] ?? null,
    [templates, selectedTemplateId]
  );

  // Trocar de template mantém o payload colado e as variáveis digitadas; só o exemplo de outro template é trocado
  useEffect(() => {
    if (!selectedTemplate) return;
    setRawJson((prev) => (!prev.trim() || templates.some((t) => t.sampleJson === prev) ? selectedTemplate.sampleJson ?? '' : prev));
  }, [selectedTemplate, templates]);

  const variables = useMemo(() => resolveRunnerVariables(selectedTemplate, rawJson, edits), [selectedTemplate, rawJson, edits]);

  const setVariables = useCallback<React.Dispatch<React.SetStateAction<Record<string, string>>>>(
    (action) => {
      const next = typeof action === 'function' ? action(variables) : action;
      setEdits((prev) => mergeVariableEdits(prev, variables, next));
    },
    [variables]
  );

  /** O valor do payload volta a valer nas variáveis que ele traz, mesmo nas digitadas. Devolve quantas são. */
  const applyPayloadValues = (json: string): number => {
    const keys = Object.keys(variablesFromPayload(json));
    setEdits((prev) => Object.fromEntries(Object.entries(prev).filter(([key]) => !keys.includes(key))));
    return keys.length;
  };

  const handleAutoExtractVariables = () => {
    const count = applyPayloadValues(rawJson);
    if (count > 0) showToast(mappedMessage(count), 'success');
    else showToast('O payload não tem nenhum campo conhecido (filial, cupom, pedido...).', 'info');
  };

  const handleLoadSampleJson = () => {
    if (!selectedTemplate?.sampleJson) return;
    setRawJson(selectedTemplate.sampleJson);
    applyPayloadValues(selectedTemplate.sampleJson);
  };

  const handleSelectIncomingPayload = (json: string) => {
    setRawJson(json);
    const count = applyPayloadValues(json);
    if (count > 0) showToast(mappedMessage(count), 'success');
  };

  return {
    templates,
    templatesLoading,
    templatesError,
    loadTemplates,
    selectedTemplateId: selectedTemplate?.id ?? '',
    setSelectedTemplateId: onSelectTemplate,
    selectedTemplate,
    selectedConnectionId,
    setSelectedConnectionId,
    oracleConnections,
    rawJson,
    setRawJson,
    variables,
    setVariables,
    removedVariables: Object.keys(edits).filter((key) => edits[key] === null),
    handleAutoExtractVariables,
    handleLoadSampleJson,
    handleSelectIncomingPayload
  };
}
