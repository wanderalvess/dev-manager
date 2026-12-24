import React, { useState } from 'react';
import type { CcwModalTab } from '../utils/ccwModalUtils';
import { CcwModalHeader } from './ccw/CcwModalHeader';
import { CcwModalTabs } from './ccw/CcwModalTabs';
import { CcwRoutinePanel } from './ccw/CcwRoutinePanel';
import { Modal } from './ui/Modal';

interface CcwRoutineModalProps {
  onClose: () => void;
  onSuccess: () => void;
  initialRoutineName?: string;
  initialTab?: CcwModalTab;
  appPath?: string;
  /** Pastas de módulo que existem no catálogo (para a atualização em lote por módulo). */
  moduleOptions?: string[];
  onNavigateToSettings?: () => void;
}

/** Janela de download: para rotina que ainda não está na pasta, a árvore da CCW e a atualização em lote. */
export const CcwRoutineModal: React.FC<CcwRoutineModalProps> = ({ onClose, onSuccess, initialRoutineName, initialTab = 'download', appPath = '', moduleOptions, onNavigateToSettings }) => {
  const [activeTab, setActiveTab] = useState<CcwModalTab>(initialTab);
  // Fechar no meio de uma operação perderia o andamento e o resultado na tela
  const [busy, setBusy] = useState(false);
  const handleClose = () => {
    if (!busy) onClose();
  };

  return (
    <Modal
      open
      onClose={handleClose}
      bare
      panelClassName="cockpit-panel border border-border/80 w-full max-w-6xl rounded-xl shadow-xl flex flex-col max-h-[90vh] overflow-hidden"
      closeOnBackdrop={false}
      closeOnEscape={false}
    >
      <CcwModalHeader appPath={appPath} onClose={handleClose} closeBlocked={busy} />
      <CcwModalTabs activeTab={activeTab} onSelect={setActiveTab} />
      <div className="@container p-5 flex-1 overflow-y-auto">
        <CcwRoutinePanel
          activeTab={activeTab}
          initialRoutineName={initialRoutineName}
          appPath={appPath}
          moduleOptions={moduleOptions}
          onSuccess={onSuccess}
          onSelectTab={setActiveTab}
          onBusyChange={setBusy}
          onNavigateToSettings={
            onNavigateToSettings &&
            (() => {
              if (busy) return;
              // A janela ficaria por cima das Configurações
              onClose();
              onNavigateToSettings();
            })
          }
        />
      </div>
    </Modal>
  );
};
