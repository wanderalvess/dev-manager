import React from 'react';
import { Layers } from 'lucide-react';
import { useQaTemplatesManager } from '../../hooks/quality/templates/useQaTemplatesManager';
import { EmptyState, LoadState } from '../ui/LoadState';
import { QaTemplatesManagerHeader } from './templates/QaTemplatesManagerHeader';
import { QaTemplatesGrid } from './templates/QaTemplatesGrid';
import { QaTemplateEditorBar } from './templates/QaTemplateEditorBar';
import { QaTemplateStepList } from './templates/QaTemplateStepList';
import { QaTemplateStepEditor } from './templates/QaTemplateStepEditor';

interface QaRegressionTemplatesManagerProps {
  onBack: () => void;
  onSelectTemplate: (templateId: string) => void;
}

export const QaRegressionTemplatesManager: React.FC<QaRegressionTemplatesManagerProps> = ({
  onBack,
  onSelectTemplate
}) => {
  const m = useQaTemplatesManager();
  const { editingTemplate, activeStepIndex } = m;
  const currentStep = editingTemplate?.steps[activeStepIndex];

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden rounded-xl border border-border bg-card">
      <QaTemplatesManagerHeader
        templatesDir={m.templatesDir}
        editing={!!editingTemplate}
        showExportAll={m.templates.length > 0}
        onBack={() => void m.confirmDiscard().then((ok) => ok && onBack())}
        onExportAll={m.handleExportAllTemplates}
        onImport={m.handleImportTemplateJson}
        onCreate={m.handleCreateNewTemplate}
      />

      {editingTemplate ? (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <QaTemplateEditorBar
            template={editingTemplate}
            onChange={m.setEditingTemplate}
            onExport={m.handleExportTemplateJson}
            onCancel={() => void m.cancelEditing()}
            onSave={m.handleSaveTemplate}
          />

          <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
            <QaTemplateStepList
              steps={editingTemplate.steps}
              activeStepIndex={activeStepIndex}
              onSelect={m.setActiveStepIndex}
              onAdd={m.handleAddStep}
              onRemove={m.handleRemoveStep}
            />

            {currentStep && (
              <QaTemplateStepEditor
                step={currentStep}
                onChange={(step) => m.handleUpdateStep(activeStepIndex, step)}
                onAddAssertion={() => m.handleAddAssertion(activeStepIndex)}
                onUpdateAssertion={(aIdx, ass) => m.handleUpdateAssertion(activeStepIndex, aIdx, ass)}
                onRemoveAssertion={(aIdx) => m.handleRemoveAssertion(activeStepIndex, aIdx)}
              />
            )}
          </div>
        </div>
      ) : (
        <LoadState
          loading={m.loading}
          error={m.loadError}
          errorTitle="Não foi possível carregar os templates"
          onRetry={m.loadTemplates}
          isEmpty={m.templates.length === 0}
          empty={<EmptyState icon={Layers} title="Nenhum template" description="Crie um novo ou importe um arquivo da equipe." />}
        >
          <QaTemplatesGrid
            templates={m.templates}
            onEdit={m.startEditing}
            onDuplicate={m.handleDuplicateTemplate}
            onExport={m.handleExportTemplateJson}
            onDelete={m.handleDeleteTemplate}
            onSelectTemplate={(id) => {
              onSelectTemplate(id);
              onBack();
            }}
          />
        </LoadState>
      )}
    </div>
  );
};
