import React from 'react';
import { MessageSquareText } from 'lucide-react';
import type { AppSettings } from '../../../../../shared/types';
import { SECTION_TITLE_CLASS } from '../../ui/PageHeader';
import { requestSupportModal } from '../../support/supportBus';

interface FeedbackSettingsCardProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
}

/** Uso → Feedback: qual webhook (um dos de Banco & Backup) pode receber o feedback, e o atalho para dar um. */
export const FeedbackSettingsCard: React.FC<FeedbackSettingsCardProps> = ({ settings, setSettings }) => {
  const hooks = settings.backupWebhooks ?? [];
  return (
    <section id="field-feedbackWebhookId" aria-labelledby="settings-feedback" className="rounded-xl border border-border bg-card p-5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id="settings-feedback" className={SECTION_TITLE_CLASS}>
            Feedback
          </h3>
          <p className="text-xs text-muted-foreground">
            O feedback vai para o Google Chat de quem mantém o Hub, e uma cópia fica nesta máquina (sem esse canal na instalação, fica só aqui).
            Se você escolher um webhook abaixo (Teams, Slack, Discord ou outro, cadastrado em Banco &amp; Backup), a tela oferece
            &quot;Enviar também para o webhook&quot;, desmarcado por padrão. Seu nome só vai se você se identificar.
          </p>
        </div>
        <button
          type="button"
          onClick={() => requestSupportModal({ type: 'feedback' })}
          className="px-3 py-1.5 bg-muted hover:bg-primary/10 text-foreground rounded-xl text-xs font-semibold flex items-center space-x-1.5 cursor-pointer"
        >
          <MessageSquareText className="w-3.5 h-3.5" />
          <span>Enviar feedback</span>
        </button>
      </div>
      <label className="flex flex-wrap items-center gap-3 text-xs text-foreground">
        <span className="font-semibold">Webhook de feedback</span>
        <select
          value={settings.feedbackWebhookId ?? ''}
          onChange={(e) => setSettings((prev) => ({ ...prev, feedbackWebhookId: e.target.value }))}
          className="h-9 px-3 rounded-xl border border-border bg-background text-xs cursor-pointer min-w-56"
        >
          <option value="">Nenhum (só guardar nesta máquina)</option>
          {hooks.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name}
              {h.enabled ? '' : ' (desligado)'}
            </option>
          ))}
        </select>
      </label>
    </section>
  );
};
