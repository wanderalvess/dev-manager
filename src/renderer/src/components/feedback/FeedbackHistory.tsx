import React from 'react';
import { Star, Trash2 } from 'lucide-react';
import type { FeedbackEntry } from '../../../../shared/feedback';
import { feedbackModuleLabel } from './feedbackModules';

interface FeedbackHistoryProps {
  entries: FeedbackEntry[];
  onRemove: (id: string) => void;
  onClear: () => void;
}

const dateLabel = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });

/** O que a pessoa já enviou: dá para ler cada comentário e apagar um ou todos da máquina. */
export const FeedbackHistory: React.FC<FeedbackHistoryProps> = ({ entries, onRemove, onClear }) => {
  if (entries.length === 0) {
    return <p className="text-xs text-muted-foreground py-6 text-center">Você ainda não enviou nenhum feedback.</p>;
  }
  return (
    <div className="space-y-2">
      <ul className="space-y-2 max-h-72 overflow-y-auto pr-1">
        {entries.map((e) => (
          <li key={e.id} className="rounded-lg border border-border/70 p-3 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 text-2xs text-muted-foreground">
                <span className="flex" aria-label={`Nota ${e.rating} de 5`}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star key={n} className={`w-3 h-3 ${n <= e.rating ? 'fill-warning text-warning' : ''}`} />
                  ))}
                </span>
                {feedbackModuleLabel(e.module)} · {dateLabel(e.createdAt)}
              </span>
              <button
                type="button"
                onClick={() => onRemove(e.id)}
                aria-label="Apagar este feedback"
                title="Apagar este feedback"
                className="p-1 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-xs text-foreground whitespace-pre-wrap break-words">{e.text}</p>
            <p className="text-2xs text-muted-foreground">
              {e.allowTestimonial ? `Autorizado como depoimento${e.authorName ? ` · ${e.authorName}` : ''}` : 'Sem nome, não autorizado como depoimento'}
              {e.sentToWebhook ? ' · enviado ao webhook' : ''}
            </p>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-2">
        <p className="text-2xs text-muted-foreground">Apagar aqui não recolhe o que já foi enviado a um webhook.</p>
        <button type="button" onClick={onClear} className="text-2xs font-semibold text-destructive hover:underline cursor-pointer shrink-0">
          Apagar tudo
        </button>
      </div>
    </div>
  );
};
