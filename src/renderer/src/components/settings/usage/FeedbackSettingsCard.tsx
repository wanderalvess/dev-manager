import React from 'react';
import type { AppSettings } from '../../../../../shared/types';
import { getAppPage } from '../../../utils/appPages';
import { requestSupportModal } from '../../support/supportBus';
import { SETTINGS_BUTTON_CLASS, SETTINGS_SELECT_CLASS, SettingsCard, SettingsField } from '../SettingsCard';

interface FeedbackSettingsCardProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
}

/** Uso → Feedback: qual webhook (um dos de Banco & Backup) pode receber o feedback, e o atalho para dar um. */
export const FeedbackSettingsCard: React.FC<FeedbackSettingsCardProps> = ({ settings, setSettings }) => {
  const hooks = settings.backupWebhooks ?? [];
  return (
    <SettingsCard
      id="field-feedbackWebhookId"
      title="Feedback"
      description="Vai para o Google Chat de quem mantém o Hub, com uma cópia neste PC. Seu nome só vai se você se identificar."
      actions={
        <button type="button" onClick={() => requestSupportModal({ type: 'feedback' })} className={SETTINGS_BUTTON_CLASS}>
          Enviar feedback
        </button>
      }
    >
      <SettingsField
        label="Webhook de feedback"
        htmlFor="feedback-webhook"
        optional
        className="max-w-xl"
        hint={`Destino extra, marcado a cada envio. Os webhooks são cadastrados em ${getAppPage('db-backups').label}.`}
      >
        <select
          id="feedback-webhook"
          value={settings.feedbackWebhookId ?? ''}
          onChange={(e) => setSettings((prev) => ({ ...prev, feedbackWebhookId: e.target.value }))}
          className={SETTINGS_SELECT_CLASS}
        >
          <option value="">Nenhum destino extra</option>
          {hooks.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name}
              {h.enabled ? '' : ' (desligado)'}
            </option>
          ))}
        </select>
      </SettingsField>
    </SettingsCard>
  );
};
