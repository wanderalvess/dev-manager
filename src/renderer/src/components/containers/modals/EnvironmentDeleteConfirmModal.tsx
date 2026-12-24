import React from 'react';
import type { ContainerEnvironment } from '../../../../../shared/types';
import { ConfirmDialog } from '../../ui/ConfirmDialog';

export interface EnvironmentDeleteConfirmModalProps {
  environment: ContainerEnvironment | null;
  onClose: () => void;
  onConfirm: (environment: ContainerEnvironment) => void;
}

export const EnvironmentDeleteConfirmModal: React.FC<EnvironmentDeleteConfirmModalProps> = ({ environment, onClose, onConfirm }) => {
  if (!environment) return null;

  return (
    <ConfirmDialog
      open
      tone="danger"
      title="Excluir grupo?"
      message={`O grupo "${environment.name}" será apagado. Os containers dele continuam como estão.`}
      confirmLabel="Excluir grupo"
      onCancel={onClose}
      onConfirm={() => onConfirm(environment)}
    />
  );
};
