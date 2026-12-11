import React, { useState } from 'react';
import { ListChecks, Plus, X } from 'lucide-react';
import { CHECKLIST_MAX, DEFAULT_DEV_CHECKLIST, type EvidenceChecklistItem } from '../../../../shared/evidenceDevContext';

const INPUT = 'h-8 px-2 border border-input rounded-[8px] bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring flex-1 min-w-0';
const BTN =
  'h-8 px-3 border border-border rounded-[8px] bg-card hover:bg-muted text-xs font-medium text-foreground flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `c${Date.now()}${Math.random().toString(16).slice(2, 8)}`);

/** Checklist de entrega do dev: marcar o que foi conferido. Sai no relatório, no comentário do Jira e na descrição do PR. */
export const ChecklistEditor: React.FC<{ items: EvidenceChecklistItem[] | undefined; onChange: (items: EvidenceChecklistItem[]) => void }> = ({ items, onChange }) => {
  const [draft, setDraft] = useState('');
  const list = items ?? [];

  if (!list.length) {
    return (
      <button type="button" className={BTN} onClick={() => onChange(DEFAULT_DEV_CHECKLIST.map((label) => ({ id: newId(), label, done: false })))}>
        <ListChecks className="w-3.5 h-3.5" /> Usar o checklist de entrega
      </button>
    );
  }

  const done = list.filter((c) => c.done).length;
  const add = () => {
    const label = draft.trim();
    if (!label || list.length >= CHECKLIST_MAX) return;
    onChange([...list, { id: newId(), label, done: false }]);
    setDraft('');
  };

  return (
    <div className="space-y-1.5">
      <p className="text-xs text-muted-foreground">
        {done} de {list.length} conferidos
      </p>
      <ul className="space-y-1">
        {list.map((c) => (
          <li key={c.id} className="flex items-center gap-2">
            <input type="checkbox" aria-label={`Conferido: ${c.label}`} checked={c.done} onChange={(e) => onChange(list.map((x) => (x.id === c.id ? { ...x, done: e.target.checked } : x)))} />
            <input
              className={INPUT}
              defaultValue={c.label}
              aria-label="Item do checklist"
              onBlur={(e) => {
                const label = e.target.value.trim();
                if (label && label !== c.label) onChange(list.map((x) => (x.id === c.id ? { ...x, label } : x)));
                else e.target.value = c.label;
              }}
            />
            <button type="button" className="p-1 rounded-[8px] text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer" title="Remover item" onClick={() => onChange(list.filter((x) => x.id !== c.id))}>
              <X className="w-3.5 h-3.5" />
            </button>
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-2">
        <input className={INPUT} placeholder="Novo item" value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <button type="button" className={BTN} disabled={!draft.trim() || list.length >= CHECKLIST_MAX} onClick={add}>
          <Plus className="w-3.5 h-3.5" /> Adicionar
        </button>
      </div>
    </div>
  );
};
