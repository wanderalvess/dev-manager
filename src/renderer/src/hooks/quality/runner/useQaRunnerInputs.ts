import type React from 'react';
import { useState, useEffect, useMemo, useCallback } from 'react';
import type { AppSettings, QaRegressionTemplate } from '../../../../../shared/types';
import { api } from '../../../services/apiBridge';
import { showToast } from '../../../components/ToastHost';
import { exportTemplateAsJsonFile } from '../../../utils/qaTemplateExportUtils';
import { mergeVariableEdits, pickDefaultConnectionId, resolveRunnerVariables, variablesFromPayload, type VariableEdits } from '../../../utils/qaRunnerUtils';

export function useQaRunnerInputs(settings: AppSettings | null, templatesVersion = 0) {
  const [templates, setTemplates] = useState<QaRegressionTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [selectedConnectionId, setSelectedConnectionId] = useState<string>('');
  const [rawJson, setRawJson] = useState<string>('');
  const [edits, setEdits] = useState<VariableEdits>({});

  const dbConnections = useMemo(() => {
    return settings?.databaseConnections || [];
  }, [settings]);

  const oracleConnections = useMemo(() => {
    return dbConnections.filter((c) => c.type === 'oracle');
  }, [dbConnections]);

  const loadTemplates = useCallback(async () => {
    try {
      if (api?.qaListTemplates) {
        const list = await api.qaListTemplates();
        setTemplates(list);
        // Mantém o escolhido; se ele foi excluído, cai no primeiro
        setSelectedTemplateId((prev) => (list.some((t) => t.id === prev) ? prev : list[0]?.id ?? ''));
      }
    } catch (err: any) {
      console.warn('Falha ao listar templates de regressivo:', err);
    }
  }, []);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates, templatesVersion]);

  const selectedTemplate = useMemo(() => {
    return templates.find((t) => t.id === selectedTemplateId) || null;
  }, [templates, selectedTemplateId]);

  useEffect(() => {
    if (!selectedConnectionId) {
      const id = pickDefaultConnectionId(oracleConnections, dbConnections);
      if (id) setSelectedConnectionId(id);
    }
  }, [oracleConnections, dbConnections, selectedConnectionId]);

  // Trocar de cenário mantém o payload colado e os binds digitados; só o exemplo de outro template é trocado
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

  /** O valor do payload volta a valer nos binds que ele traz, mesmo nos que foram digitados. Devolve quantos são. */
  const applyPayloadValues = (json: string): number => {
    const keys = Object.keys(variablesFromPayload(json));
    setEdits((prev) => Object.fromEntries(Object.entries(prev).filter(([key]) => !keys.includes(key))));
    return keys.length;
  };

  const handleAutoExtractVariables = () => {
    if (!rawJson.trim()) {
      showToast('Cole primeiro o payload JSON da API ou PDV.', 'info');
      return;
    }
    const keysCount = applyPayloadValues(rawJson);
    if (keysCount > 0) {
      showToast(`${keysCount} variáveis mapeadas automaticamente do JSON!`, 'success');
    } else {
      showToast('Nenhum parâmetro conhecido foi encontrado no JSON informado.', 'info');
    }
  };

  const handleLoadSampleJson = () => {
    if (selectedTemplate?.sampleJson) {
      setRawJson(selectedTemplate.sampleJson);
      applyPayloadValues(selectedTemplate.sampleJson);
      showToast('Payload JSON de exemplo carregado!', 'success');
    } else {
      showToast('Este template não possui JSON de exemplo configurado.', 'info');
    }
  };

  const handleSelectIncomingPayload = (json: string) => {
    setRawJson(json);
    const keysCount = applyPayloadValues(json);
    if (keysCount > 0) {
      showToast(`${keysCount} variáveis mapeadas automaticamente do JSON!`, 'success');
    }
  };

  const handleExportCurrentTemplate = useCallback(() => {
    if (!selectedTemplate) {
      showToast('Selecione um cenário de teste para exportar.', 'info');
      return;
    }
    exportTemplateAsJsonFile(selectedTemplate);
    showToast(`Template "${selectedTemplate.name}" exportado com sucesso!`, 'success');
  }, [selectedTemplate]);

  return {
    templates,
    selectedTemplateId,
    setSelectedTemplateId,
    selectedTemplate,
    selectedConnectionId,
    setSelectedConnectionId,
    dbConnections,
    rawJson,
    setRawJson,
    variables,
    setVariables,
    removedVariables: Object.keys(edits).filter((key) => edits[key] === null),
    handleAutoExtractVariables,
    handleLoadSampleJson,
    handleSelectIncomingPayload,
    handleExportCurrentTemplate
  };
}
