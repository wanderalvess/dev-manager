import React, { useEffect, useState } from 'react';
import { MessageSquareText } from 'lucide-react';
import { SUPPORT_GENERAL_MODULE, type SupportTicketState, type SupportTicketType } from '../../../../shared/supportTicket';
import { LAYER } from '../ui/layers';
import { Modal } from '../ui/Modal';
import { requestConfirm, showNotice } from '../ui/confirmService';
import { showToast } from '../ToastHost';
import { FeedbackHistory } from '../feedback/FeedbackHistory';
import { FEEDBACK_MODULE_OPTIONS, feedbackModuleLabel } from '../feedback/feedbackModules';
import { useFeedback } from '../feedback/useFeedback';
import { SupportForm, type SupportSubmission } from './SupportForm';
import { readAuthor, saveAuthor } from './supportAuthor';
import { onSupportModalRequested } from './supportBus';

interface OpenedSupport {
  type: SupportTicketType;
  module: string;
  state: SupportTicketState;
}

/** O Electron embrulha o erro do processo principal em "Error invoking remote method…". */
const errorText = (err: unknown): string =>
  err instanceof Error ? err.message.replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '') : 'Não foi possível enviar.';

/** Suporte e feedback num lugar só. Se o envio falhar, continua aberto com o que a pessoa escreveu. */
export const SupportModal: React.FC = () => {
  const [opened, setOpened] = useState<OpenedSupport | null>(null);
  const [tab, setTab] = useState<'send' | 'history'>('send');
  const [busy, setBusy] = useState(false);
  const feedback = useFeedback(!!opened);

  useEffect(
    () =>
      onSupportModalRequested(({ page, type }) => {
        const module = FEEDBACK_MODULE_OPTIONS.some((o) => o.id === page) ? (page as string) : SUPPORT_GENERAL_MODULE;
        window.electronAPI
          .getSupportTicketState()
          .then((state) => {
            setTab('send');
            setOpened({ module, state, type: state.available ? (type ?? 'bug') : 'feedback' });
          })
          .catch((err) => showToast(errorText(err), 'error'));
      }),
    []
  );

  const handleSubmit = async ({ ticket, allowTestimonial, sendToWebhook }: SupportSubmission, available: boolean) => {
    setBusy(true);
    try {
      const sent = available ? await window.electronAPI.submitSupportTicket(ticket, feedbackModuleLabel(ticket.module)) : null;
      if (ticket.name) saveAuthor({ name: ticket.name.trim(), contact: ticket.contact?.trim() ?? '' });
      if (ticket.type === 'feedback') {
        const local = feedback.submit({
          rating: ticket.rating ?? 0,
          module: ticket.module,
          text: ticket.description,
          allowTestimonial,
          authorName: allowTestimonial ? ticket.name : undefined,
          sendToWebhook
        });
        // Já enviado ao chat: falhar a cópia local não pode reabrir o formulário e gerar envio repetido
        const saved = sent ? await local.catch(() => null) : await local;
        setOpened(null);
        if (!saved) showToast('Feedback enviado, mas a cópia nesta máquina não foi salva.', 'error');
        else if (saved.webhook && !saved.webhook.sent) showToast(`Feedback salvo, mas o webhook falhou: ${saved.webhook.error ?? 'erro desconhecido'}`, 'error');
        else showToast(sent ? 'Obrigado! Seu feedback foi enviado.' : 'Obrigado! Seu feedback foi salvo.', 'success');
        return;
      }
      setOpened(null);
      void showNotice({ tone: 'primary', title: 'Chamado enviado', message: `Protocolo ${sent?.protocol}. Cite esse número se precisar falar sobre ele.` });
    } catch (err) {
      showToast(errorText(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleClear = async () => {
    const confirmed = await requestConfirm({
      title: 'Apagar todo o feedback?',
      message: 'Os comentários guardados nesta máquina serão apagados. O que já foi enviado não é recolhido.',
      confirmLabel: 'Apagar tudo',
      tone: 'danger'
    });
    if (confirmed) await feedback.clear();
  };

  const tabClass = (active: boolean) =>
    `px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${active ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:text-foreground'}`;

  return (
    <Modal
      open={!!opened}
      onClose={() => setOpened(null)}
      size="lg"
      title="Suporte e feedback"
      icon={<MessageSquareText className="w-5 h-5 text-primary" />}
      closeOnBackdrop={false}
      closeOnEscape={false}
      dismissible={!busy}
      zIndexClass={LAYER.overHome}
    >
      {opened && (
        <div className="space-y-4">
          {feedback.entries.length > 0 && (
            <div className="flex gap-1" role="tablist">
              <button type="button" role="tab" aria-selected={tab === 'send'} className={tabClass(tab === 'send')} onClick={() => setTab('send')}>
                Enviar
              </button>
              <button type="button" role="tab" aria-selected={tab === 'history'} className={tabClass(tab === 'history')} onClick={() => setTab('history')}>
                Meus feedbacks ({feedback.entries.length})
              </button>
            </div>
          )}
          {/* Escondido, e não desmontado: olhar o histórico não apaga o que já foi digitado */}
          <div hidden={tab !== 'send'}>
            <SupportForm
              initialType={opened.type}
              initialModule={opened.module}
              initialAuthor={readAuthor(opened.state.suggestedAuthor)}
              environment={opened.state.environment}
              available={opened.state.available}
              webhookName={feedback.webhookName}
              busy={busy}
              onSubmit={(submission) => void handleSubmit(submission, opened.state.available)}
            />
          </div>
          {tab === 'history' && (
            <FeedbackHistory entries={feedback.entries} onRemove={(id) => void feedback.remove(id)} onClear={() => void handleClear()} />
          )}
        </div>
      )}
    </Modal>
  );
};
