import React from 'react';
import { Check, Copy, Play } from 'lucide-react';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard';

interface SqlSnippetBoxProps {
  label: string;
  code: string;
  /** Presente quando dá para rodar o SQL dali mesmo (consultas). */
  onRun?: () => void;
  className?: string;
}

/** Trecho de SQL pronto: dá para selecionar, copiar e, quando é consulta, executar. */
export const SqlSnippetBox: React.FC<SqlSnippetBoxProps> = ({ label, code, onRun, className = '' }) => {
  const { copy, copiedKey } = useCopyToClipboard();
  const copied = copiedKey === 'snippet';
  return (
    <div className={`rounded-lg border border-border bg-background flex flex-col min-h-0 ${className}`}>
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-border shrink-0">
        <span className="text-2xs text-muted-foreground truncate">{label}</span>
        <span className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => copy(code, 'snippet')}
            aria-label={`Copiar: ${label}`}
            className="flex items-center gap-1 text-2xs font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3 h-3 text-success" /> : <Copy className="w-3 h-3" />}
            {copied ? 'Copiado' : 'Copiar'}
          </button>
          {onRun && (
            <button
              type="button"
              onClick={onRun}
              aria-label={`Executar: ${label}`}
              className="flex items-center gap-1 text-2xs font-semibold text-primary hover:underline cursor-pointer"
            >
              <Play className="w-3 h-3" />
              Executar
            </button>
          )}
        </span>
      </div>
      <pre className="px-3 py-2 text-xs font-mono text-foreground whitespace-pre-wrap wrap-break-word overflow-auto select-text cursor-text">{code}</pre>
    </div>
  );
};
