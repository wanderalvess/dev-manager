import React, { useEffect, useState } from 'react';
import { MessageSquareText } from 'lucide-react';
import { requestSupportModal } from '../support/supportBus';

/**
 * Pedido leve de feedback (issue #16). Vive só na tela de início, então nunca aparece por cima de uma automação em
 * andamento nem em cima do que a pessoa está fazendo numa página. Quem decide se é hora é o serviço (poucas vezes:
 * depois de muitos usos e de vários dias); "Agora não" e abrir a tela contam como pedido feito.
 */
export const FeedbackAsk: React.FC = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let alive = true;
    window.electronAPI
      ?.shouldAskFeedback?.()
      .then((ask) => alive && setVisible(ask))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  if (!visible) return null;

  const answer = (openForm: boolean) => {
    setVisible(false);
    void window.electronAPI.dismissFeedbackPrompt().catch(() => undefined);
    if (openForm) requestSupportModal({ type: 'feedback' });
  };

  return (
    <div role="status" className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-border bg-card px-3 py-1.5 text-xs">
      <MessageSquareText className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
      <span className="text-foreground">Como está sendo usar o Hub Manager?</span>
      <button type="button" onClick={() => answer(true)} className="font-semibold text-primary hover:underline cursor-pointer">
        Dar feedback
      </button>
      <button type="button" onClick={() => answer(false)} className="text-muted-foreground hover:text-foreground cursor-pointer">
        Agora não
      </button>
    </div>
  );
};
