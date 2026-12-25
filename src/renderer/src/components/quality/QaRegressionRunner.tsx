import React, { useState } from 'react';
import { Layers } from 'lucide-react';
import { AppSettings } from '../../../../shared/types';
import { useQaRunnerInputs } from '../../hooks/quality/runner/useQaRunnerInputs';
import { useQaRunnerExecution } from '../../hooks/quality/runner/useQaRunnerExecution';
import { EmptyState, LoadState, UI_BUTTON_CLASS } from '../ui/LoadState';
import { QaFetchPayloadModal } from './modals/QaFetchPayloadModal';
import { QaRunnerToolbar } from './runner/QaRunnerToolbar';
import { QaRunnerInputPanel } from './runner/QaRunnerInputPanel';
import { QaRunnerIdleState, QaRunnerRunningState } from './runner/QaRunnerPlaceholders';
import { QaRunnerResultHeader } from './runner/QaRunnerResultHeader';
import { QaRunnerResultFilters } from './runner/QaRunnerResultFilters';
import { QaRunnerStepCard } from './runner/QaRunnerStepCard';
import { QaRunnerSqlModal, QaRunnerRowsModal } from './runner/QaRunnerInspectModals';
import { useTabActivity } from '../../hooks/app/useTabActivity';

interface QaRegressionRunnerProps {
  settings: AppSettings | null;
  /** Muda ao voltar de "Gerenciar templates": a lista é relida. */
  templatesVersion?: number;
  selectedTemplateId: string;
  onSelectTemplate: (id: string) => void;
  onNavigate?: (tab: string) => void;
  onOpenTemplatesManager?: () => void;
}

export const QaRegressionRunner: React.FC<QaRegressionRunnerProps> = ({
  settings,
  templatesVersion = 0,
  selectedTemplateId,
  onSelectTemplate,
  onNavigate,
  onOpenTemplatesManager
}) => {
  const inputs = useQaRunnerInputs({ settings, templatesVersion, selectedTemplateId, onSelectTemplate });
  const { selectedTemplate, selectedConnectionId, variables } = inputs;
  const exec = useQaRunnerExecution({
    selectedTemplate,
    selectedConnectionId,
    rawJson: inputs.rawJson,
    variables,
    removedVariables: inputs.removedVariables
  });
  const { executionResult, isRunning } = exec;
  useTabActivity('quality-regression', 'running', 'Cenário em execução', isRunning);

  const [stepSqlModal, setStepSqlModal] = useState<{ title: string; sql: string } | null>(null);
  const [rowsModal, setRowsModal] = useState<{ title: string; rows: any[] } | null>(null);
  const [isFetchPayloadModalOpen, setIsFetchPayloadModalOpen] = useState<boolean>(false);

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden rounded-xl border border-border bg-card">
      <LoadState
        loading={inputs.templatesLoading}
        error={inputs.templatesError}
        errorTitle="Não foi possível carregar os templates"
        onRetry={inputs.loadTemplates}
        isEmpty={inputs.templates.length === 0}
        empty={
          <EmptyState
            icon={Layers}
            title="Nenhum template"
            description="Crie ou importe um template para começar."
            action={
              onOpenTemplatesManager && (
                <button type="button" onClick={onOpenTemplatesManager} className={UI_BUTTON_CLASS}>
                  Gerenciar templates
                </button>
              )
            }
          />
        }
      >
        <QaRunnerToolbar
          oracleConnections={inputs.oracleConnections}
          connectionsKnown={settings !== null}
          templates={inputs.templates}
          selectedTemplate={selectedTemplate}
          selectedTemplateId={inputs.selectedTemplateId}
          selectedConnectionId={selectedConnectionId}
          isRunning={isRunning}
          onSelectConnection={inputs.setSelectedConnectionId}
          onSelectTemplate={inputs.setSelectedTemplateId}
          onRun={exec.handleRunSuite}
          onNavigate={onNavigate}
          onOpenTemplatesManager={onOpenTemplatesManager}
        />

        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          <QaRunnerInputPanel
            rawJson={inputs.rawJson}
            onChangeJson={inputs.setRawJson}
            variables={variables}
            setVariables={inputs.setVariables}
            onOpenFetchPayload={() => setIsFetchPayloadModalOpen(true)}
            onLoadSample={inputs.handleLoadSampleJson}
            hasSample={!!selectedTemplate?.sampleJson}
            onAutoExtract={inputs.handleAutoExtractVariables}
          />

          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {!executionResult && !isRunning && (
              <QaRunnerIdleState
                selectedTemplate={selectedTemplate}
                variablesCount={Object.keys(variables).length}
                hasConnection={!!selectedConnectionId}
              />
            )}

            {isRunning && <QaRunnerRunningState />}

            {executionResult && (
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                <QaRunnerResultHeader
                  result={executionResult}
                  outdated={exec.isResultOutdated}
                  issueKey={exec.issueKey}
                  onChangeIssueKey={exec.setIssueKey}
                  copiedKey={exec.copiedKey}
                  onCopyMarkdown={exec.handleCopyMarkdownReport}
                  onCopyJira={exec.handleCopyJiraMarkup}
                />

                <QaRunnerResultFilters
                  stepResults={executionResult.stepResults}
                  resultFilter={exec.resultFilter}
                  onChangeFilter={exec.setResultFilter}
                  resultSearch={exec.resultSearch}
                  onChangeSearch={exec.setResultSearch}
                  onExpandAll={exec.expandAllSteps}
                  onCollapseAll={exec.collapseAllSteps}
                />

                <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                  {exec.filteredSteps.length === 0 ? (
                    <EmptyState title="Nenhum passo com este filtro" />
                  ) : (
                    exec.filteredSteps.map((step) => (
                      <QaRunnerStepCard
                        key={step.stepId}
                        step={step}
                        isExpanded={exec.expandedSteps.has(step.stepId)}
                        onToggle={exec.toggleStepExpanded}
                        onShowSql={(title, sql) => setStepSqlModal({ title, sql })}
                        onShowRows={(title, rows) => setRowsModal({ title, rows })}
                      />
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </LoadState>

      {stepSqlModal && (
        <QaRunnerSqlModal
          title={stepSqlModal.title}
          sql={stepSqlModal.sql}
          copied={exec.copiedKey === 'modal-sql'}
          onClose={() => setStepSqlModal(null)}
          onCopy={() => void exec.copy(stepSqlModal.sql, 'modal-sql')}
        />
      )}

      {rowsModal && <QaRunnerRowsModal title={rowsModal.title} rows={rowsModal.rows} onClose={() => setRowsModal(null)} />}

      <QaFetchPayloadModal
        isOpen={isFetchPayloadModalOpen}
        onClose={() => setIsFetchPayloadModalOpen(false)}
        onSelectPayload={inputs.handleSelectIncomingPayload}
        connectionId={selectedConnectionId}
        defaultFilial={variables.codFilial || '1'}
        defaultCupom={variables.numCupom || ''}
      />
    </div>
  );
};
