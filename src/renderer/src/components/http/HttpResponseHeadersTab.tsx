import React from 'react';
import { Copy, Check } from 'lucide-react';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard';

interface HttpResponseHeadersTabProps {
  headers: Record<string, string>;
}

export const HttpResponseHeadersTab: React.FC<HttpResponseHeadersTabProps> = ({ headers }) => {
  const { copy, copiedKey } = useCopyToClipboard();
  const entries = Object.entries(headers || {});

  if (entries.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-center text-muted-foreground py-8 text-xs">
        Nenhum cabeçalho retornado pelo servidor.
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background rounded border border-border">
      <div className="flex items-center justify-end px-3 py-1.5 border-b border-border bg-muted/40">
        <button
          type="button"
          onClick={() => void copy(entries.map(([k, v]) => `${k}: ${v}`).join('\n'), 'headers')}
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          title="Copiar todos os cabeçalhos"
        >
          {copiedKey ? <Check className="w-3 h-3 text-success" /> : <Copy className="w-3 h-3" />}
          <span>{copiedKey ? 'Copiados' : 'Copiar'}</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto space-y-1 p-2 font-mono text-xs">
        {entries.map(([k, v]) => (
          <div key={k} className="flex gap-2 py-0.5 border-b border-border/40 text-xs">
            <span className="font-semibold text-primary shrink-0">{k}:</span>
            <span className="text-foreground break-all">{v}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
