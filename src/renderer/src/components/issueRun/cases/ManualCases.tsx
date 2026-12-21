import React, { useState } from 'react';
import { parseCaseKeys } from '../../../utils/issueRunView';

/** Campo para informar casos à mão (chaves separadas por vírgula, espaço ou linha). */
export const ManualCases: React.FC<{ busy: boolean; defaultOpen: boolean; onAdd: (keys: string[]) => Promise<boolean> }> = ({ busy, defaultOpen, onAdd }) => {
  const [open, setOpen] = useState(defaultOpen);
  const [text, setText] = useState('');
  const parsed = parseCaseKeys(text);

  if (!open && !defaultOpen) {
    return (
      <p className="text-sm text-muted-foreground">
        Falta algum caso?{' '}
        <button type="button" onClick={() => setOpen(true)} className="text-primary underline cursor-pointer">
          Informar casos à mão
        </button>
      </p>
    );
  }

  const submit = async () => {
    if (parsed.keys.length === 0) return;
    if (await onAdd(parsed.keys)) setText('');
  };

  return (
    <div>
      <label htmlFor="issue-run-manual" className="block text-xs font-medium text-muted-foreground mb-1.5">
        Informar casos à mão (ex.: WIN-T105, WIN-T106)
      </label>
      <div className="flex gap-2 items-start">
        <textarea
          id="issue-run-manual"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          placeholder="WIN-T105, WIN-T106"
          className="flex-1 px-3 py-2 rounded-[10px] border border-border bg-background font-mono text-sm text-foreground resize-none focus:outline-none focus:ring-2 focus:ring-primary/40"
        />
        <button
          type="button"
          onClick={() => void submit()}
          disabled={busy || parsed.keys.length === 0}
          className="h-10 px-4 rounded-[10px] border border-border bg-card hover:bg-muted text-sm font-medium text-foreground cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Adicionar
        </button>
      </div>
      {parsed.invalid.length > 0 && <p className="mt-1.5 text-xs text-danger">Não parecem chaves de caso (PROJ-T123): {parsed.invalid.join(', ')}</p>}
    </div>
  );
};
