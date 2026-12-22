import React, { useState } from 'react';
import { Send } from 'lucide-react';
import {
  SUPPORT_MAX_CONTACT,
  SUPPORT_MAX_DESCRIPTION,
  SUPPORT_MAX_NAME,
  SUPPORT_MAX_TITLE,
  SUPPORT_TICKET_TYPES,
  type SupportEnvironment,
  type SupportTicketInput,
  type SupportTicketType
} from '../../../../shared/supportTicket';
import { FEEDBACK_MODULE_OPTIONS } from '../feedback/feedbackModules';

interface SupportTicketFormProps {
  initialModule: string;
  initialName: string;
  initialContact: string;
  environment: SupportEnvironment;
  busy: boolean;
  onSubmit: (input: SupportTicketInput) => void;
}

const FIELD = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground';
const LABEL = 'text-xs font-semibold text-foreground';

/** Tipo, tela, título, descrição e quem está abrindo. Tudo o que vai junto aparece na tela antes do envio. */
export const SupportTicketForm: React.FC<SupportTicketFormProps> = ({ initialModule, initialName, initialContact, environment, busy, onSubmit }) => {
  const [type, setType] = useState<SupportTicketType>('bug');
  const [module, setModule] = useState(initialModule);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [name, setName] = useState(initialName);
  const [contact, setContact] = useState(initialContact);
  const [includeEnvironment, setIncludeEnvironment] = useState(true);

  const canSubmit = !!title.trim() && !!description.trim() && !!name.trim() && !busy;

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) onSubmit({ type, module, title, description, name, contact, includeEnvironment });
      }}
    >
      <div className="flex gap-1" role="group" aria-label="Tipo do chamado">
        {SUPPORT_TICKET_TYPES.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={type === t.id}
            onClick={() => setType(t.id)}
            className={`flex-1 h-9 rounded-lg border text-xs font-semibold cursor-pointer ${
              type === t.id ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:text-foreground'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <label className="block space-y-1">
        <span className={LABEL}>Em qual tela?</span>
        <select value={module} onChange={(e) => setModule(e.target.value)} className={`${FIELD} h-9 cursor-pointer`}>
          {FEEDBACK_MODULE_OPTIONS.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </label>

      <label className="block space-y-1">
        <span className={LABEL}>Título</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={SUPPORT_MAX_TITLE} className={`${FIELD} h-9`} />
      </label>

      <label className="block space-y-1">
        <span className={LABEL}>O que aconteceu?</span>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={SUPPORT_MAX_DESCRIPTION}
          rows={5}
          placeholder="O que você fez, o que esperava e o que apareceu. Cole a mensagem de erro, se houver."
          className={`${FIELD} resize-y`}
        />
        <span className="block text-2xs text-muted-foreground">Não cole senhas, tokens nem dados de clientes.</span>
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1">
          <span className={LABEL}>Seu nome</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={SUPPORT_MAX_NAME} className={`${FIELD} h-9`} />
        </label>
        <label className="block space-y-1">
          <span className={LABEL}>Contato (opcional)</span>
          <input
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            maxLength={SUPPORT_MAX_CONTACT}
            placeholder="E-mail ou chat"
            className={`${FIELD} h-9`}
          />
        </label>
      </div>

      <label className="flex items-start gap-2 text-xs text-foreground cursor-pointer">
        <input type="checkbox" checked={includeEnvironment} onChange={(e) => setIncludeEnvironment(e.target.checked)} className="mt-0.5" />
        <span>
          Enviar também a versão: Hub {environment.appVersion}, {environment.system}
        </span>
      </label>

      <button
        type="submit"
        disabled={!canSubmit}
        className="w-full h-10 rounded-xl bg-primary text-primary-foreground text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Send className="w-4 h-4" />
        {busy ? 'Enviando…' : 'Enviar chamado'}
      </button>
      <p className="text-2xs text-muted-foreground">
        O chamado vai para o Google Chat de quem mantém o Hub Manager. A resposta chega por fora do app, no seu contato.
      </p>
    </form>
  );
};
