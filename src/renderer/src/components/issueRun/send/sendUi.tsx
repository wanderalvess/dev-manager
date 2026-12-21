import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Circle, Copy, XCircle } from 'lucide-react';
import { copyText } from '../../../utils/clipboard';
import type { SendTone } from '../../../utils/issueRunSend';

export const SEND_BTN =
  'h-9 px-3 border border-border rounded-[10px] bg-card hover:bg-muted text-sm font-medium text-foreground flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

const TONE_CLASS: Record<SendTone, string> = {
  neutral: 'bg-muted text-muted-foreground border-border',
  success: 'bg-success/10 text-success border-success/30',
  warning: 'bg-warning/10 text-warning border-warning/30',
  danger: 'bg-danger/10 text-danger border-danger/30'
};

const TONE_ICON: Record<SendTone, React.ReactNode> = {
  neutral: <Circle className="w-3.5 h-3.5" aria-hidden="true" />,
  success: <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />,
  warning: <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />,
  danger: <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
};

/** Etiqueta com ícone e texto: o estado nunca depende só da cor. */
export const StatusChip: React.FC<{ tone: SendTone; label: string }> = ({ tone, label }) => (
  <span className={`inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full border text-xs font-medium whitespace-nowrap ${TONE_CLASS[tone]}`}>
    {TONE_ICON[tone]}
    {label}
  </span>
);

/** Falha de um destino: a mensagem (com "Como resolver", quando o backend a manda) e o botão de copiar. */
export const ErrorBlock: React.FC<{ message: string }> = ({ message }) => {
  const [copied, setCopied] = useState(false);
  const copy = () =>
    void copyText(message).then((ok) => {
      if (!ok) return;
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    });
  return (
    <div role="alert" className="rounded-[10px] border border-danger/30 bg-danger/5 p-3 space-y-2">
      <p className="text-sm text-foreground whitespace-pre-wrap break-words select-text">{message}</p>
      <button type="button" className={SEND_BTN} onClick={copy}>
        <Copy className="w-3.5 h-3.5" /> {copied ? 'Copiado' : 'Copiar erro'}
      </button>
    </div>
  );
};
