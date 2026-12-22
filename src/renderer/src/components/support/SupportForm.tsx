import React, { useState } from 'react';
import { Send } from 'lucide-react';
import {
  SUPPORT_MAX_CONTACT,
  SUPPORT_MAX_DESCRIPTION,
  SUPPORT_MAX_NAME,
  SUPPORT_MAX_TITLE,
  SUPPORT_TICKET_TYPES,
  type SupportAuthor,
  type SupportEnvironment,
  type SupportTicketInput,
  type SupportTicketType
} from '../../../../shared/supportTicket';
import { FEEDBACK_MAX_TEXT } from '../../../../shared/feedback';
import { FEEDBACK_MODULE_OPTIONS } from '../feedback/feedbackModules';
import { RatingField } from './RatingField';

export interface SupportSubmission {
  ticket: SupportTicketInput;
  /** Só no feedback: autoriza o comentário como depoimento, com o nome. */
  allowTestimonial: boolean;
  /** Só no feedback: manda também ao webhook do time, se houver um. */
  sendToWebhook: boolean;
}

interface SupportFormProps {
  initialType: SupportTicketType;
  initialModule: string;
  initialAuthor: SupportAuthor;
  environment: SupportEnvironment;
  /** Há canal até quem mantém o Hub? Sem ele só existe o feedback, guardado na máquina. */
  available: boolean;
  webhookName: string | null;
  busy: boolean;
  onSubmit: (submission: SupportSubmission) => void;
}

const FIELD = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground';
const LABEL = 'text-xs font-semibold text-foreground';
const CHECK = 'flex items-start gap-2 text-xs text-foreground cursor-pointer';

const PLACEHOLDER: Record<SupportTicketType, string> = {
  bug: 'O que você fez, o que esperava e o que apareceu. Cole a mensagem de erro, se houver.',
  question: 'O que você quer fazer e em que ponto parou.',
  idea: 'O que facilitaria o seu dia e como você faz isso hoje.',
  feedback: 'O que funcionou, o que atrapalhou, o que faltou…'
};

/** Um formulário para erro, dúvida, sugestão e feedback. O feedback troca o título pela nota e pode ir sem nome. */
export const SupportForm: React.FC<SupportFormProps> = ({ initialType, initialModule, initialAuthor, environment, available, webhookName, busy, onSubmit }) => {
  const [type, setType] = useState<SupportTicketType>(initialType);
  const [module, setModule] = useState(initialModule);
  const [title, setTitle] = useState('');
  const [rating, setRating] = useState(0);
  const [description, setDescription] = useState('');
  const [name, setName] = useState(initialAuthor.name);
  const [contact, setContact] = useState(initialAuthor.contact);
  const [identify, setIdentify] = useState(false);
  const [allowTestimonial, setAllowTestimonial] = useState(false);
  const [sendToWebhook, setSendToWebhook] = useState(false);
  const [includeEnvironment, setIncludeEnvironment] = useState(true);

  const isFeedback = type === 'feedback';
  const withName = !isFeedback || identify;
  const canSubmit =
    !busy && !!description.trim() && (isFeedback ? rating > 0 : !!title.trim()) && (!withName || !!name.trim());

  const submit = () =>
    onSubmit({
      ticket: {
        type,
        module,
        description,
        ...(isFeedback ? { rating } : { title }),
        ...(withName ? { name, contact } : {}),
        includeEnvironment: available && includeEnvironment
      },
      allowTestimonial: isFeedback && identify && allowTestimonial,
      sendToWebhook: isFeedback && !!webhookName && sendToWebhook
    });

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) submit();
      }}
    >
      {available && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="group" aria-label="Sobre o que é?">
          {SUPPORT_TICKET_TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={type === t.id}
              onClick={() => setType(t.id)}
              className={`rounded-lg border px-3 py-2 text-left cursor-pointer ${
                type === t.id ? 'border-primary bg-primary/10 text-primary' : 'border-border text-foreground hover:bg-muted'
              }`}
            >
              <span className="block text-sm font-semibold">{t.label}</span>
              <span className="block text-2xs text-muted-foreground">{t.hint}</span>
            </button>
          ))}
        </div>
      )}

      {isFeedback && <RatingField value={rating} onChange={setRating} />}

      <div className={`grid gap-3 ${isFeedback ? '' : 'sm:grid-cols-2'}`}>
        <label className="block space-y-1">
          <span className={LABEL}>Em qual tela?</span>
          <select value={module} onChange={(e) => setModule(e.target.value)} className={`${FIELD} h-10 cursor-pointer`}>
            {FEEDBACK_MODULE_OPTIONS.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        {!isFeedback && (
          <label className="block space-y-1">
            <span className={LABEL}>Título</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={SUPPORT_MAX_TITLE} className={`${FIELD} h-10`} />
          </label>
        )}
      </div>

      <label className="block space-y-1">
        <span className={LABEL}>{isFeedback ? 'Comentário' : 'Conte o que aconteceu'}</span>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={isFeedback ? FEEDBACK_MAX_TEXT : SUPPORT_MAX_DESCRIPTION}
          rows={7}
          placeholder={PLACEHOLDER[type]}
          className={`${FIELD} resize-y`}
        />
        <span className="block text-2xs text-muted-foreground">Não cole senhas, tokens nem dados de clientes.</span>
      </label>

      {isFeedback && (
        <label className={CHECK}>
          <input type="checkbox" checked={identify} onChange={(e) => setIdentify(e.target.checked)} className="mt-0.5" />
          <span>Quero me identificar (sem marcar, seu nome não é enviado nem guardado)</span>
        </label>
      )}

      {withName && (
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className={LABEL}>Seu nome</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={SUPPORT_MAX_NAME} className={`${FIELD} h-10`} />
          </label>
          <label className="block space-y-1">
            <span className={LABEL}>Contato (opcional)</span>
            <input
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              maxLength={SUPPORT_MAX_CONTACT}
              placeholder="E-mail ou chat"
              className={`${FIELD} h-10`}
            />
          </label>
        </div>
      )}

      {isFeedback && identify && (
        <label className={CHECK}>
          <input type="checkbox" checked={allowTestimonial} onChange={(e) => setAllowTestimonial(e.target.checked)} className="mt-0.5" />
          <span>Autorizo usar este comentário como depoimento, com meu nome.</span>
        </label>
      )}
      {isFeedback && webhookName && (
        <label className={CHECK}>
          <input type="checkbox" checked={sendToWebhook} onChange={(e) => setSendToWebhook(e.target.checked)} className="mt-0.5" />
          <span>
            Enviar também para o webhook <strong>{webhookName}</strong>.
          </span>
        </label>
      )}
      {available && (
        <label className={CHECK}>
          <input type="checkbox" checked={includeEnvironment} onChange={(e) => setIncludeEnvironment(e.target.checked)} className="mt-0.5" />
          <span>
            Enviar também a versão: Hub {environment.appVersion}, {environment.system}
          </span>
        </label>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-2xs text-muted-foreground flex-1 min-w-52">
          {!available
            ? 'O feedback fica salvo só nesta máquina.'
            : isFeedback
              ? 'Vai para o Google Chat de quem mantém o Hub, e uma cópia fica nesta máquina.'
              : 'Vai para o Google Chat de quem mantém o Hub. A resposta chega por fora do app, no seu contato.'}
        </p>
        <button
          type="submit"
          disabled={!canSubmit}
          className="h-10 px-6 rounded-xl bg-primary text-primary-foreground text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Send className="w-4 h-4" />
          {busy ? 'Enviando…' : 'Enviar'}
        </button>
      </div>
    </form>
  );
};
