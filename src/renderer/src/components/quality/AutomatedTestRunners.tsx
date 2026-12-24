import React from 'react';
import { TestExecutionResult } from '../../../../shared/types';
import { QualityValidationItem } from '../../utils/qualityPageUtils';
import { useTestRunners } from '../../hooks/quality/testrunners/useTestRunners';
import { RunnerListPanel } from './testrunners/RunnerListPanel';
import { ConsolePanel } from './testrunners/ConsolePanel';
import { RunnerEditorModal } from './testrunners/RunnerEditorModal';

interface AutomatedTestRunnersProps {
  validationItems: QualityValidationItem[];
  onSyncWithValidationMatrix?: (runnerId: string, result: TestExecutionResult) => void;
}

export const AutomatedTestRunners: React.FC<AutomatedTestRunnersProps> = ({ validationItems, onSyncWithValidationMatrix }) => {
  const state = useTestRunners();
  // Vendo um log do histórico, o console mostra só ele; a execução atual segue guardada em `live`
  const shown = state.viewedHistory;

  return (
    <div className="flex-1 min-h-0 flex flex-col md:flex-row gap-3 overflow-hidden">
      <RunnerListPanel
        runners={state.runners}
        loading={state.loading}
        loadError={state.loadError}
        onRetry={state.loadData}
        runningRunnerId={state.runningRunnerId}
        onCreate={state.openNewRunner}
        onAddPreset={state.handleAddPreset}
        onExecute={state.handleExecute}
        onEdit={state.openEditRunner}
        onDelete={state.handleDeleteRunner}
      />

      <ConsolePanel
        activeTab={state.activeRightTab}
        onTabChange={state.setActiveRightTab}
        history={state.history}
        runningRunnerId={state.runningRunnerId}
        output={shown ? shown.output || '' : state.liveOutput}
        result={shown ?? state.liveResult}
        viewedHistory={shown}
        hasLive={!!state.runningRunnerId || !!state.liveOutput}
        onBackToLive={state.backToLive}
        canSync={!!onSyncWithValidationMatrix}
        onAbort={state.handleAbort}
        onClearConsole={state.clearConsole}
        onClearHistory={state.handleClearHistory}
        onViewLog={state.viewHistoryLog}
        onSync={(runnerId, result) => onSyncWithValidationMatrix?.(runnerId, result)}
      />

      {state.isEditorModalOpen && (
        <RunnerEditorModal
          runner={state.editingRunner}
          validationItems={validationItems}
          onChange={state.setEditingRunner}
          onClose={state.closeEditor}
          onSave={state.handleSaveRunner}
        />
      )}
    </div>
  );
};
