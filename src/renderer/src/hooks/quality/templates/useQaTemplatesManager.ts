import React, { useState, useEffect, useCallback, useRef } from 'react';
import type {
  QaRegressionAssertion,
  QaRegressionStep,
  QaRegressionTemplate
} from '../../../../../shared/types';
import { api } from '../../../services/apiBridge';
import { showToast } from '../../../components/ToastHost';
import { requestConfirm } from '../../../components/ui/confirmService';
import { errorText } from '../../../utils/issueRunView';
import {
  exportTemplateAsJsonFile,
  exportTemplatesBundleAsJsonFile
} from '../../../utils/qaTemplateExportUtils';
import {
  clampActiveIndex,
  createBlankTemplate,
  createNewAssertion,
  createNewStep,
  duplicateTemplate,
  getTemplateSaveError,
  parseImportedTemplates,
  replaceAssertionAt,
  replaceStepAt,
  templateFileId
} from '../../../utils/qaTemplatesManagerUtils';

export function useQaTemplatesManager() {
  const [templates, setTemplates] = useState<QaRegressionTemplate[]>([]);
  const [templatesDir, setTemplatesDir] = useState<string>('');
  const [editingTemplate, setEditingTemplate] = useState<QaRegressionTemplate | null>(null);
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadTemplates = useCallback(async () => {
    setLoading(true);
    try {
      const [list, dir] = await Promise.all([api.qaListTemplates(), api.qaGetTemplatesDir()]);
      setTemplates(list || []);
      setTemplatesDir(dir);
      setLoadError(null);
    } catch (err) {
      setLoadError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  // Como o template estava ao abrir a edição, para saber se há algo a perder
  const pristineRef = useRef('');

  const startEditing = (tmpl: QaRegressionTemplate) => {
    pristineRef.current = JSON.stringify(tmpl);
    setEditingTemplate(tmpl);
    setActiveStepIndex(0);
  };

  /** Pergunta antes de sair da edição com alterações não salvas. */
  const confirmDiscard = async (): Promise<boolean> =>
    !editingTemplate ||
    JSON.stringify(editingTemplate) === pristineRef.current ||
    requestConfirm({
      title: 'Descartar alterações?',
      message: `As alterações em "${editingTemplate.name || 'template sem nome'}" não foram salvas.`,
      confirmLabel: 'Descartar',
      cancelLabel: 'Continuar editando',
      tone: 'warning'
    });

  const cancelEditing = async () => {
    if (await confirmDiscard()) setEditingTemplate(null);
  };

  const handleCreateNewTemplate = async () => {
    if (await confirmDiscard()) startEditing(createBlankTemplate());
  };

  const handleDuplicateTemplate = (tmpl: QaRegressionTemplate) =>
    startEditing(duplicateTemplate(tmpl));

  const handleDeleteTemplate = async (tmpl: QaRegressionTemplate) => {
    const confirmed = await requestConfirm({
      title: 'Excluir template?',
      message: `"${tmpl.name}" e seus ${tmpl.steps.length} passo(s) serão apagados do disco. Para guardar uma cópia, exporte antes.`,
      confirmLabel: 'Excluir',
      tone: 'danger'
    });
    if (!confirmed) return;

    try {
      if (await api.qaDeleteTemplate(tmpl.id)) showToast(`Template "${tmpl.name}" excluído.`, 'info');
      else showToast(`Não encontrei o arquivo do template "${tmpl.name}".`, 'error');
      void loadTemplates();
    } catch (err) {
      showToast(`Não foi possível excluir o template: ${errorText(err)}`, 'error');
    }
  };

  const handleSaveTemplate = async () => {
    if (!editingTemplate) return;
    const problem = getTemplateSaveError(editingTemplate);
    if (problem) {
      showToast(problem, 'error');
      return;
    }

    try {
      await api.qaSaveTemplate({ ...editingTemplate, sampleJson: editingTemplate.sampleJson?.trim() || undefined });
      showToast('Template salvo.', 'success');
      void loadTemplates();
      setEditingTemplate(null);
    } catch (err) {
      showToast(`Não foi possível salvar o template: ${errorText(err)}`, 'error');
    }
  };

  const handleExportTemplateJson = (tmpl: QaRegressionTemplate) => {
    exportTemplateAsJsonFile(tmpl);
    showToast(`Template "${tmpl.name}" exportado com sucesso!`, 'success');
  };

  const handleExportAllTemplates = () => {
    if (templates.length === 0) {
      showToast('Nenhum template disponível para exportação.', 'info');
      return;
    }
    exportTemplatesBundleAsJsonFile(templates);
    showToast(`${templates.length} templates exportados com sucesso em lote!`, 'success');
  };

  const handleImportTemplateJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const incoming = parseImportedTemplates(event.target?.result as string);
        const existing = new Set(templates.map((t) => templateFileId(t.id)));
        const replaced = incoming.filter((t) => existing.has(templateFileId(t.id)));
        if (
          replaced.length &&
          !(await requestConfirm({
            title: replaced.length === 1 ? 'Substituir o template?' : `Substituir ${replaced.length} templates?`,
            message: `Já existe template com o mesmo identificador: ${replaced.map((t) => t.name).join(', ')}. A versão do arquivo entra no lugar da atual.`,
            confirmLabel: 'Substituir',
            tone: 'warning'
          }))
        )
          return;
        if (!api?.qaSaveTemplate) return;
        for (const template of incoming) await api.qaSaveTemplate(template);
        showToast(incoming.length === 1 ? `Template "${incoming[0].name}" importado com sucesso!` : `${incoming.length} templates importados com sucesso!`, 'success');
        loadTemplates();
      } catch (err: any) {
        showToast(`Não consegui importar. ${err.message}`, 'error');
        loadTemplates();
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleAddStep = () => {
    if (!editingTemplate) return;
    const newStep: QaRegressionStep = createNewStep(editingTemplate.steps.length);
    setEditingTemplate({
      ...editingTemplate,
      steps: [...editingTemplate.steps, newStep]
    });
    setActiveStepIndex(editingTemplate.steps.length);
  };

  const handleRemoveStep = async (idx: number) => {
    if (!editingTemplate) return;
    const step = editingTemplate.steps[idx];
    if (
      !(await requestConfirm({
        title: 'Remover passo?',
        message: `"${step.title || `Passo ${idx + 1}`}" sai do template com a consulta e ${step.assertions.length} verificação(ões).`,
        confirmLabel: 'Remover',
        tone: 'danger'
      }))
    )
      return;
    const updated = editingTemplate.steps.filter((_, i) => i !== idx);
    setEditingTemplate({ ...editingTemplate, steps: updated });
    if (activeStepIndex >= updated.length) {
      setActiveStepIndex(clampActiveIndex(activeStepIndex, updated.length));
    }
  };

  const handleUpdateStep = (stepIndex: number, step: QaRegressionStep) => {
    if (!editingTemplate) return;
    setEditingTemplate(replaceStepAt(editingTemplate, stepIndex, step));
  };

  const handleAddAssertion = (stepIndex: number) => {
    if (!editingTemplate) return;
    const targetStep = editingTemplate.steps[stepIndex];
    if (!targetStep) return;

    const newAss: QaRegressionAssertion = createNewAssertion();
    handleUpdateStep(stepIndex, {
      ...targetStep,
      assertions: [...targetStep.assertions, newAss]
    });
  };

  const handleRemoveAssertion = (stepIndex: number, assIndex: number) => {
    if (!editingTemplate) return;
    const targetStep = editingTemplate.steps[stepIndex];
    if (!targetStep) return;

    handleUpdateStep(stepIndex, {
      ...targetStep,
      assertions: targetStep.assertions.filter((_, i) => i !== assIndex)
    });
  };

  const handleUpdateAssertion = (
    stepIndex: number,
    assIndex: number,
    assertion: QaRegressionAssertion
  ) => {
    if (!editingTemplate) return;
    setEditingTemplate(replaceAssertionAt(editingTemplate, stepIndex, assIndex, assertion));
  };

  return {
    templates,
    templatesDir,
    editingTemplate,
    setEditingTemplate,
    activeStepIndex,
    setActiveStepIndex,
    loading,
    loadError,
    loadTemplates,
    startEditing,
    confirmDiscard,
    cancelEditing,
    handleCreateNewTemplate,
    handleDuplicateTemplate,
    handleDeleteTemplate,
    handleSaveTemplate,
    handleExportTemplateJson,
    handleExportAllTemplates,
    handleImportTemplateJson,
    handleAddStep,
    handleRemoveStep,
    handleUpdateStep,
    handleAddAssertion,
    handleRemoveAssertion,
    handleUpdateAssertion
  };
}
