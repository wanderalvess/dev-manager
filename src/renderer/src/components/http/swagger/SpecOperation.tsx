import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Copy, Lock, Play } from 'lucide-react';
import { HttpBadge } from '../HttpBadge';
import { SpecParameters } from './SpecParameters';
import { SpecResponses } from './SpecResponses';
import { SpecTryResult } from './SpecTryResult';
import { useSpecExecution, type SpecExecutionContext } from './useSpecExecution';
import type { SpecObject, SpecOperationModel } from '../../../utils/swagger/specTypes';

interface SpecOperationProps {
  document: SpecObject;
  operation: SpecOperationModel;
  context: SpecExecutionContext;
}

const SECTION = 'text-xs font-semibold text-foreground';
const BUTTON =
  'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-default';

export const SpecOperation: React.FC<SpecOperationProps> = ({ document, operation, context }) => {
  const [open, setOpen] = useState(false);
  const run = useSpecExecution(document, operation, context);
  return (
    <div className="rounded-lg border border-border bg-card">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 px-2.5 py-2 text-left cursor-pointer hover:bg-muted/50 rounded-lg"
      >
        {open ? <ChevronDown className="w-3.5 h-3.5 shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 shrink-0" />}
        <span className="w-16 shrink-0 text-center">
          <HttpBadge method={operation.method} />
        </span>
        <span className={`font-mono text-xs font-semibold text-foreground break-all ${operation.deprecated ? 'line-through' : ''}`}>
          {operation.path}
        </span>
        <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{operation.summary}</span>
        {operation.security.length > 0 && <Lock className="w-3.5 h-3.5 shrink-0 text-muted-foreground" aria-label="Exige autorização" />}
      </button>

      {open && (
        <div className="space-y-3 border-t border-border p-3">
          {operation.description && <p className="max-w-prose text-xs text-muted-foreground">{operation.description}</p>}
          {operation.operationId && <p className="font-mono text-xs text-muted-foreground">operationId: {operation.operationId}</p>}

          <h4 className={SECTION}>Parâmetros</h4>
          <SpecParameters parameters={operation.parameters} values={run.values} onChange={run.setValue} />

          {operation.requestBody && (
            <div className="space-y-1">
              <h4 className={SECTION}>
                Corpo <span className="font-mono font-normal text-muted-foreground">{operation.requestBody.contentType}</span>
              </h4>
              <textarea
                aria-label="Corpo da requisição"
                value={run.body}
                onChange={(e) => run.setBody(e.target.value)}
                rows={8}
                spellCheck={false}
                className="w-full rounded-md border border-input bg-background p-2 font-mono text-xs text-foreground"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={run.execute} disabled={run.isRunning} className={`${BUTTON} bg-primary text-primary-foreground`}>
              <Play className="w-3.5 h-3.5" />
              {run.isRunning ? 'Executando...' : 'Executar'}
            </button>
            <button type="button" onClick={run.copyCurl} className={`${BUTTON} border border-border text-foreground hover:bg-muted`}>
              <Copy className="w-3.5 h-3.5" />
              Copiar cURL
            </button>
            {run.usesEnvironmentToken && (
              <span className="text-xs text-muted-foreground">Vai com o TOKEN do ambiente {context.environmentName}.</span>
            )}
          </div>

          {run.response && <SpecTryResult response={run.response} />}

          <h4 className={SECTION}>Respostas</h4>
          <SpecResponses document={document} responses={operation.responses} />
        </div>
      )}
    </div>
  );
};
