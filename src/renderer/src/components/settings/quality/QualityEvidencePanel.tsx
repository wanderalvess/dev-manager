import React from 'react';
import type { AppSettings } from '../../../../../shared/types';
import { getAppPage } from '../../../utils/appPages';
import { AFTER_CAPTURE_OPTIONS } from '../../../utils/evidenceAfterCapture';
import { SettingsCard } from '../SettingsCard';
import { SettingsOwnerLink } from '../SettingsOwnerLink';

interface QualityEvidencePanelProps {
  settings: AppSettings;
  onNavigate?: (page: string) => void;
}

/** O que a tela de Evidências sugere depois de um print. Quem muda é a própria tela. */
export const QualityEvidencePanel: React.FC<QualityEvidencePanelProps> = ({ settings, onNavigate }) => {
  const label = getAppPage('evidence').label;
  const current = AFTER_CAPTURE_OPTIONS.find((o) => o.value === settings.evidenceAfterCapture) ?? AFTER_CAPTURE_OPTIONS[0];
  return (
    <SettingsCard title={label}>
      <SettingsOwnerLink
        id="field-evidenceAfterCapture"
        label="Depois de um print ou vídeo"
        value={current.label}
        hint={current.hint}
        actionLabel={`Abrir ${label}`}
        onAction={() => onNavigate?.('evidence')}
      />
    </SettingsCard>
  );
};
