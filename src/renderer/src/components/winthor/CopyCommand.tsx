import React from 'react';
import { Check, Copy } from 'lucide-react';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard';

/** Comando para a pessoa copiar e rodar: o Hub só mostra. */
export const CopyCommand: React.FC<{ command: string }> = ({ command }) => {
  const { copy, copiedKey } = useCopyToClipboard(2000);
  const copied = copiedKey === command;
  return (
    <div className="mt-1.5 flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-2">
      <code className="min-w-0 flex-1 font-mono text-2xs text-foreground break-all select-text">{command}</code>
      <button type="button" onClick={() => void copy(command)} className="shrink-0 inline-flex items-center gap-1 h-7 px-2 rounded-md border border-border bg-card hover:bg-muted text-xs font-medium text-foreground cursor-pointer">
        {copied ? <Check className="w-3 h-3 text-success" /> : <Copy className="w-3 h-3" />} <span role="status">{copied ? 'Copiado' : 'Copiar'}</span>
      </button>
    </div>
  );
};
