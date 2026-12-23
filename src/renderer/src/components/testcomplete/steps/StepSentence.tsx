import React, { useState } from 'react';
import type { StepLine, StepPiece } from '../../../utils/testCompleteStepText';
import { LONG_TEXT_CLASS } from '../Section';

export type RenameField = (target: string, name: string) => void;

/** Nome do campo: um clique abre a correção, que fica salva nesta máquina. */
const Field: React.FC<{ piece: Extract<StepPiece, { field: string }>; onRename: RenameField }> = ({ piece, onRename }) => {
  const [draft, setDraft] = useState<string | null>(null);
  const save = (event: React.FormEvent) => {
    event.preventDefault();
    if (draft !== null && draft.trim() !== piece.field) onRename(piece.target, draft);
    setDraft(null);
  };
  if (draft !== null) {
    return (
      <form onSubmit={save} className="inline-flex items-center gap-1 align-baseline">
        <input
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && setDraft(null)}
          aria-label={`Nome simples de ${piece.target}`}
          className="h-6 w-48 px-2 rounded border border-border bg-background text-xs text-foreground"
        />
        <button type="submit" className="text-xs text-primary font-semibold cursor-pointer">
          Salvar
        </button>
      </form>
    );
  }
  return (
    <>
      <button
        type="button"
        onClick={() => setDraft(piece.field)}
        title="Corrigir o nome deste campo"
        className="font-semibold text-foreground underline decoration-dotted underline-offset-2 cursor-pointer"
      >
        {piece.field}
      </button>
      {piece.technical && <span className="text-muted-foreground font-mono text-2xs"> {piece.technical}</span>}
    </>
  );
};

export const Pieces: React.FC<{ pieces: StepPiece[]; onRename: RenameField }> = ({ pieces, onRename }) => (
  <>
    {pieces.map((piece, i) => {
      if (typeof piece === 'string') return <React.Fragment key={i}>{piece}</React.Fragment>;
      if ('key' in piece) {
        return (
          <kbd key={i} className="px-1.5 rounded border border-border bg-muted font-mono text-2xs text-foreground">
            {piece.key}
          </kbd>
        );
      }
      if ('value' in piece) {
        return (
          <strong key={i} className="text-foreground">
            {piece.value}
          </strong>
        );
      }
      return <Field key={i} piece={piece} onRename={onRename} />;
    })}
  </>
);

export const Sentence: React.FC<{ line: StepLine; onRename: RenameField }> = ({ line, onRename }) => (
  <li className={`text-xs ${LONG_TEXT_CLASS} ${line.note ? 'list-none -ml-4 italic text-muted-foreground' : 'text-foreground'}`}>
    <Pieces pieces={line.pieces} onRename={onRename} />
    {line.condition && <span className="text-warning"> ({line.condition})</span>}
  </li>
);
