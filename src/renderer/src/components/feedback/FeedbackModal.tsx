import React, { useEffect, useState } from 'react';
import { MessageSquareText, X } from 'lucide-react';
import type { FeedbackInput } from '../../../../shared/feedback';
import { Modal } from '../ui/Modal';
import { requestConfirm } from '../ui/confirmService';
import { showToast } from '../ToastHost';
import { FeedbackForm } from './FeedbackForm';
import { FeedbackHistory } from './FeedbackHistory';
import { onFeedbackModalRequested } from './feedbackBus';
import { useFeedback } from './useFeedback';

type Tab = 'send' | 'history';

/** Tela de feedback (issue #16): aberta pelo botão do Header e pelo pedido leve da tela de início. */
export const FeedbackModal: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('send');
  const [busy, setBusy] = useState(false);
  const feedback = useFeedback(open);

  useEffect(
    () =>
      onFeedbackModalRequested(() => {
        setTab('send');
        setOpen(true);
      }),
    []
  );

  const handleSubmit = async (input: FeedbackInput) => {
    setBusy(true);
    try {
      const result = await feedback.submit(input);
      if (result.webhook && !result.webhook.sent) {
        showToast(`Feedback salvo, mas o webhook falhou: ${result.webhook.error ?? 'erro desconhecido'}`, 'error');
      } else {
        showToast('Obrigado! Seu feedback foi salvo.', 'success');
      }
      setOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Não foi possível enviar o feedback.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleClear = async () => {
    const confirmed = await requestConfirm({
      title: 'Apagar todo o feedback?',
      message: 'Os comentários guardados nesta máquina serão apagados. O que já foi enviado a um webhook não é recolhido.',
      confirmLabel: 'Apagar tudo',
      tone: 'danger'
    });
    if (confirmed) await feedback.clear();
  };

  const tabClass = (t: Tab) =>
    `px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${tab === t ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:text-foreground'}`;

  return (
    <Modal
      open={open}
      onClose={() => setOpen(false)}
      bare
      closeOnBackdrop={false}
      closeOnEscape={false}
      zIndexClass="z-10004"
      ariaLabel="Enviar feedback"
      panelClassName="bg-card text-card-foreground border border-border/80 rounded-xl shadow-lg max-w-md w-full p-5 space-y-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <MessageSquareText className="w-5 h-5 text-primary" />
          <h2 className="text-sm font-bold text-foreground">Feedback sobre o Hub Manager</h2>
        </div>
        <button type="button" onClick={() => setOpen(false)} aria-label="Fechar" className="p-1 rounded text-muted-foreground hover:text-foreground cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="flex gap-1" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'send'} className={tabClass('send')} onClick={() => setTab('send')}>
          Enviar
        </button>
        <button type="button" role="tab" aria-selected={tab === 'history'} className={tabClass('history')} onClick={() => setTab('history')}>
          Meus envios{feedback.entries.length > 0 ? ` (${feedback.entries.length})` : ''}
        </button>
      </div>
      {tab === 'send' ? (
        <FeedbackForm webhookName={feedback.webhookName} busy={busy} onSubmit={(input) => void handleSubmit(input)} />
      ) : (
        <FeedbackHistory entries={feedback.entries} onRemove={(id) => void feedback.remove(id)} onClear={() => void handleClear()} />
      )}
    </Modal>
  );
};
