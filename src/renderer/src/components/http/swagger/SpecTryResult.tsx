import React from 'react';
import { statusTone } from '../../../utils/swagger/statusTone';
import type { HttpResponseData } from '../../../../../shared/types';

const MAX_SHOWN_CHARS = 200_000;

function pretty(response: HttpResponseData): string {
  if (!response.isJson || response.body.length > MAX_SHOWN_CHARS) return response.body.slice(0, MAX_SHOWN_CHARS);
  return JSON.stringify(JSON.parse(response.body), null, 2);
}

export const SpecTryResult: React.FC<{ response: HttpResponseData }> = ({ response }) => (
  <div className="rounded-md border border-border p-2 space-y-1.5" aria-live="polite">
    <div className="flex flex-wrap items-baseline gap-x-3 text-xs">
      <span className={`font-mono font-bold ${response.status ? statusTone(String(response.status)) : 'text-danger'}`}>
        {response.status ? `${response.status} ${response.statusText}` : 'Sem resposta'}
      </span>
      <span className="text-muted-foreground">{response.durationMs} ms</span>
      <span className="text-muted-foreground">{response.sizeBytes} bytes</span>
    </div>
    {response.error ? (
      <p className="text-xs text-danger whitespace-pre-wrap">{response.error}</p>
    ) : (
      <>
        <pre className="max-h-80 overflow-auto rounded bg-muted/40 p-2 font-mono text-xs text-foreground">
          {pretty(response) || '(corpo vazio)'}
        </pre>
        {response.body.length > MAX_SHOWN_CHARS && (
          <p className="text-xs text-warning">Resposta cortada. Envie a mesma requisição pelo API Studio para ver inteira.</p>
        )}
        <details>
          <summary className="cursor-pointer text-xs text-muted-foreground">Cabeçalhos da resposta</summary>
          <pre className="mt-1 overflow-auto font-mono text-xs text-muted-foreground">
            {Object.entries(response.headers)
              .map(([key, value]) => `${key}: ${value}`)
              .join('\n')}
          </pre>
        </details>
      </>
    )}
  </div>
);
