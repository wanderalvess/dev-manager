import React, { useState } from 'react';
import { QualityPageHeader } from '../components/quality/page/QualityPageHeader';
import { QualityMetricsStrip } from '../components/quality/page/QualityMetricsStrip';
import { QualityMatrixPanel } from '../components/quality/page/QualityMatrixPanel';
import { QualityReadinessPanel } from '../components/quality/page/QualityReadinessPanel';
import { QualityAddItemModal } from '../components/quality/page/QualityAddItemModal';
import { useQualityValidation } from '../hooks/quality/page/useQualityValidation';
import { useQualityAddItemForm } from '../hooks/quality/page/useQualityAddItemForm';
import { isReleaseReady, type QualityTabMode } from '../utils/qualityPageView';

// Homologação: matriz de cenários e prontidão da release. TAUT, Test Runners, Validador Regressivo e Validação de
// Cenários têm página própria (QualityTautPage, QualityRunnersPage, QualityRegressionPage, QualityScenariosPage).
export const QualityPage: React.FC = () => {
  const [tabMode, setTabMode] = useState<QualityTabMode>('matrix');
  const validation = useQualityValidation();
  const { items, metrics } = validation;
  const addForm = useQualityAddItemForm(validation.addItem, validation.updateItem);

  const handleFilterByStatus = (status: string) => {
    validation.setStatusFilter(status);
    setTabMode('matrix');
  };

  return (
    <div className="h-full w-full flex flex-col gap-3 px-4 py-3 md:px-5 md:py-4 overflow-hidden bg-background">
      <QualityPageHeader
        tabMode={tabMode}
        onTabChange={setTabMode}
        itemsCount={items.length}
        readinessScore={metrics.readinessScore}
        releaseReady={isReleaseReady(metrics)}
        releaseVersion={validation.releaseVersion}
        onReleaseVersionChange={validation.setReleaseVersion}
        copiedKey={validation.copiedKey}
        onCopyReport={validation.handleCopyReport}
        onOpenAddModal={addForm.openCreate}
      />

      <div className="flex-1 min-h-0 overflow-y-auto space-y-3">
        <QualityMetricsStrip metrics={metrics} onFilterStatus={handleFilterByStatus} />

        {tabMode === 'matrix' && (
          <QualityMatrixPanel
            filteredItems={validation.filteredItems}
            totalCount={items.length}
            searchTerm={validation.searchTerm}
            onSearchTermChange={validation.setSearchTerm}
            statusFilter={validation.statusFilter}
            onStatusFilterChange={validation.setStatusFilter}
            categoryFilter={validation.categoryFilter}
            onCategoryFilterChange={validation.setCategoryFilter}
            onRestoreExamples={validation.handleRestoreExamples}
            onStatusChange={validation.handleStatusChange}
            onDeleteItem={validation.handleDeleteItem}
            onEditItem={addForm.openEdit}
            onExportCsv={validation.handleExportCsv}
            sortKey={validation.sortKey}
            sortDir={validation.sortDir}
            onSort={validation.handleSort}
          />
        )}

        {tabMode === 'readiness' && <QualityReadinessPanel metrics={metrics} items={items} />}
      </div>

      {addForm.isAddModalOpen && (
        <QualityAddItemModal
          title={addForm.newTitle}
          onTitleChange={addForm.setNewTitle}
          target={addForm.newTarget}
          onTargetChange={addForm.setNewTarget}
          category={addForm.newCategory}
          onCategoryChange={addForm.setNewCategory}
          notes={addForm.newNotes}
          onNotesChange={addForm.setNewNotes}
          onSubmit={addForm.handleAddItem}
          onClose={addForm.closeModal}
          isEditing={addForm.isEditing}
        />
      )}
    </div>
  );
};
