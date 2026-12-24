import React from 'react';
import type { PathStatusInfo } from '../../../../shared/types';
import { SettingsStatus } from './SettingsControls';

/** "Encontrado" ou "Não encontrado" junto do rótulo do caminho. Campo vazio não é erro: não mostra nada. */
export const PathStatusBadge: React.FC<{ status: PathStatusInfo | undefined }> = ({ status }) => {
  if (!status || !status.path.trim()) return null;
  return status.exists ? (
    <SettingsStatus tone="success" title={status.message}>
      Encontrado
    </SettingsStatus>
  ) : (
    <SettingsStatus tone="danger" title={status.message}>
      Não encontrado
    </SettingsStatus>
  );
};
