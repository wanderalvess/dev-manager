import React, { useState } from 'react';
import { Send, Star } from 'lucide-react';
import { FEEDBACK_MAX_NAME, FEEDBACK_MAX_TEXT, type FeedbackInput } from '../../../../shared/feedback';
import { FEEDBACK_MODULE_OPTIONS } from './feedbackModules';

interface FeedbackFormProps {
  /** Nome do webhook de feedback configurado; `null` esconde a opção de envio. */
  webhookName: string | null;
  busy: boolean;
  onSubmit: (input: FeedbackInput) => void;
}

const FIELD = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground';

/** Nota de 1 a 5, módulo, texto livre, autorização de depoimento e, se houver webhook, o envio opcional. */
export const FeedbackForm: React.FC<FeedbackFormProps> = ({ webhookName, busy, onSubmit }) => {
  const [rating, setRating] = useState(0);
  const [module, setModule] = useState(FEEDBACK_MODULE_OPTIONS[0].id);
  const [text, setText] = useState('');
  const [allowTestimonial, setAllowTestimonial] = useState(false);
  const [authorName, setAuthorName] = useState('');
  const [sendToWebhook, setSendToWebhook] = useState(false);

  const canSubmit = rating >= 1 && text.trim().length > 0 && !busy;

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!canSubmit) return;
        onSubmit({ rating, module, text, allowTestimonial, authorName: allowTestimonial ? authorName : undefined, sendToWebhook: !!webhookName && sendToWebhook });
      }}
    >
      <fieldset className="space-y-1">
        <legend className="text-xs font-semibold text-foreground">Nota</legend>
        <div className="flex items-center gap-1" role="radiogroup" aria-label="Nota de 1 a 5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={rating === n}
              aria-label={`${n} de 5`}
              onClick={() => setRating(n)}
              className="p-1 rounded cursor-pointer"
            >
              <Star className={`w-6 h-6 ${n <= rating ? 'fill-warning text-warning' : 'text-muted-foreground'}`} />
            </button>
          ))}
        </div>
      </fieldset>

      <label className="block space-y-1">
        <span className="text-xs font-semibold text-foreground">Sobre qual parte?</span>
        <select value={module} onChange={(e) => setModule(e.target.value)} className={`${FIELD} h-9 cursor-pointer`}>
          {FEEDBACK_MODULE_OPTIONS.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </label>

      <label className="block space-y-1">
        <span className="text-xs font-semibold text-foreground">Comentário</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={FEEDBACK_MAX_TEXT}
          rows={4}
          placeholder="O que funcionou, o que atrapalhou, o que faltou…"
          className={`${FIELD} resize-y`}
        />
        <span className="block text-2xs text-muted-foreground">Não cole senhas, tokens nem dados de clientes: o texto fica salvo nesta máquina.</span>
      </label>

      <div className="space-y-2 rounded-lg border border-border/70 bg-muted/30 p-3">
        <label className="flex items-start gap-2 text-xs text-foreground cursor-pointer">
          <input type="checkbox" checked={allowTestimonial} onChange={(e) => setAllowTestimonial(e.target.checked)} className="mt-0.5" />
          <span>Autorizo usar este comentário como depoimento, com meu nome.</span>
        </label>
        {allowTestimonial && (
          <label className="block space-y-1">
            <span className="text-2xs text-muted-foreground">Nome que pode aparecer junto do comentário</span>
            <input value={authorName} onChange={(e) => setAuthorName(e.target.value)} maxLength={FEEDBACK_MAX_NAME} className={`${FIELD} h-9`} />
          </label>
        )}
        <p className="text-2xs text-muted-foreground">Sem essa autorização, seu nome nunca é guardado nem enviado.</p>
      </div>

      {webhookName && (
        <label className="flex items-start gap-2 text-xs text-foreground cursor-pointer">
          <input type="checkbox" checked={sendToWebhook} onChange={(e) => setSendToWebhook(e.target.checked)} className="mt-0.5" />
          <span>
            Enviar também para o webhook <strong>{webhookName}</strong>.
          </span>
        </label>
      )}

      <button
        type="submit"
        disabled={!canSubmit}
        className="w-full h-10 rounded-xl bg-primary text-primary-foreground text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Send className="w-4 h-4" />
        Enviar feedback
      </button>
    </form>
  );
};
