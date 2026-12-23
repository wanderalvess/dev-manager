import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

/** Comando para a pessoa copiar e rodar: o Hub só mostra. */
export const CopyCommand: React.FC<{ command: string }> = ({ command }) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false); // sem permissão: o texto continua selecionável
    }
  };
  return (
    <div className="mt-1.5 flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-2">
      <code className="min-w-0 flex-1 font-mono text-2xs text-foreground break-all select-text">{command}</code>
      <button type="button" onClick={() => void copy()} className="shrink-0 inline-flex items-center gap-1 h-7 px-2 rounded-md border border-border bg-card hover:bg-muted text-xs font-medium text-foreground cursor-pointer">
        {copied ? <Check className="w-3 h-3 text-success" /> : <Copy className="w-3 h-3" />} <span role="status">{copied ? 'Copiado' : 'Copiar'}</span>
      </button>
    </div>
  );
};
