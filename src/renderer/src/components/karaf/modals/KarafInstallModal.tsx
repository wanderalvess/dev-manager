import React from 'react';
import type { GitProjectInfo, KarafBundleInfo } from '../../../../../shared/types';
import { useKarafInstallModal } from '../../../hooks/karaf/useKarafInstallModal';
import { KarafInstallModalHeader } from '../install/KarafInstallModalHeader';
import { KarafInstallSourceSelector } from '../install/KarafInstallSourceSelector';
import { KarafInstallSourceFields } from '../install/KarafInstallSourceFields';
import { KarafInstallOptionsBar } from '../install/KarafInstallOptionsBar';
import { KarafInstallDepReport } from '../install/KarafInstallDepReport';
import { KarafInstallModalFooter } from '../install/KarafInstallModalFooter';
import { Modal } from '../../ui/Modal';
import { showToast } from '../../ToastHost';

interface KarafInstallModalProps {
  isOpen: boolean;
  updatingTargetBundle: KarafBundleInfo | null;
  projects: GitProjectInfo[];
  initialCoords?: string;
  initialVersion?: string;
  onClose: () => void;
  onSuccess: () => Promise<void> | void;
}

export const KarafInstallModal: React.FC<KarafInstallModalProps> = ({
  isOpen,
  updatingTargetBundle,
  projects,
  initialCoords = '',
  initialVersion = '',
  onClose,
  onSuccess
}) => {
  const state = useKarafInstallModal({
    isOpen,
    updatingTargetBundle,
    projects,
    initialCoords,
    initialVersion,
    // Sucesso fecha o modal: a saída completa já ficou no console do dock.
    onSuccess: async () => {
      await onSuccess();
      showToast(updatingTargetBundle ? 'Versão do bundle atualizada.' : 'Bundle instalado.', 'success');
      onClose();
    }
  });

  if (!isOpen) return null;

  return (
    <Modal
      open
      onClose={onClose}
      bare
      panelClassName="bg-card border border-border rounded-xl shadow-lg w-full max-w-3xl flex flex-col overflow-hidden animate-fade-in"
      closeOnBackdrop={false}
      closeOnEscape={false}
    >
      <KarafInstallModalHeader updatingTargetBundle={updatingTargetBundle} onClose={onClose} />

      <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
        <KarafInstallSourceSelector value={state.installSourceType} onChange={state.setInstallSourceType} />

        <KarafInstallSourceFields
          sourceType={state.installSourceType}
          projects={projects}
          selectedProjectPath={state.selectedProjectPath}
          mvnCoordinate={state.mvnCoordinate}
          filePath={state.filePath}
          targetVersion={state.targetVersion}
          computedLocation={state.computedLocation}
          onSelectProject={state.handleSelectProject}
          onMvnCoordinateChange={state.setMvnCoordinate}
          onFilePathChange={state.setFilePath}
          onTargetVersionChange={state.setTargetVersion}
          onSelectFile={state.handleSelectFile}
        />

        <KarafInstallOptionsBar
          isUpdate={!!updatingTargetBundle}
          startImmediately={state.installStartImmediately}
          isChecking={state.isCheckingInstallDeps}
          canCheck={!!state.computedLocation}
          onStartImmediatelyChange={state.setInstallStartImmediately}
          onCheck={state.handleCheckInstallImpact}
        />

        {state.installDepError && (
          <p role="alert" className="text-xs text-danger whitespace-pre-wrap break-words">{state.installDepError}</p>
        )}
        {state.installDepCheck && <KarafInstallDepReport check={state.installDepCheck} />}

        {state.installLog && (
          <div className="p-3 bg-background border border-border rounded-xl font-mono text-2xs text-foreground overflow-x-auto whitespace-pre-wrap max-h-48 overflow-y-auto">
            {state.installLog}
          </div>
        )}
      </div>

      <KarafInstallModalFooter
        isUpdate={!!updatingTargetBundle}
        isInstalling={state.isInstalling}
        canConfirm={!!state.computedLocation}
        onClose={onClose}
        onConfirm={state.handleConfirmInstall}
      />
    </Modal>
  );
};
