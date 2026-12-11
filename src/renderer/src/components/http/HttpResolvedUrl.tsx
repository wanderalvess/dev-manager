import React, { useMemo } from 'react';
import { AlertTriangle, CornerDownRight } from 'lucide-react';
import { HttpRequestItem } from '../../../../shared/types';
import { findMissingVariables, hasVariables, splitTemplate } from '../../utils/httpVariablePreview';

interface HttpResolvedUrlProps {
  request: HttpRequestItem;
  variables: Record<string, string>;
  environmentName?: string;
  /** Abre o editor de variáveis já posicionado na variável clicada. */
  onOpenVariables: (focusVariable?: string) => void;
}

/** Linha abaixo da URL: mostra o endereço real depois de trocar as variáveis e acusa as que estão sem valor. */
export const HttpResolvedUrl: React.FC<HttpResolvedUrlProps> = ({
  request,
  variables,
  environmentName,
  onOpenVariables
}) => {
  const segments = useMemo(() => splitTemplate(request.url, variables), [request.url, variables]);
  const missing = useMemo(() => findMissingVariables(request, variables), [request, variables]);

  if (!hasVariables(request.url) && missing.length === 0) return null;

  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
      {hasVariables(request.url) && (
        <div className="flex items-center gap-1.5 min-w-0 text-muted-foreground">
          <CornerDownRight className="w-3.5 h-3.5 shrink-0" />
          <span className="shrink-0">Envia para</span>
          <span className="font-mono text-foreground truncate" title="URL depois de trocar as variáveis do ambiente">
            {segments.map((segment, index) =>
              segment.kind === 'missing' ? (
                <span key={index} className="text-warning font-semibold">
                  {segment.text}
                </span>
              ) : segment.kind === 'resolved' ? (
                <span key={index} className="text-primary" title={`{{${segment.name}}}`}>
                  {segment.text}
                </span>
              ) : (
                <span key={index}>{segment.text}</span>
              )
            )}
          </span>
        </div>
      )}

      {missing.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="flex items-center gap-1 text-warning font-medium">
            <AlertTriangle className="w-3.5 h-3.5" />
            Sem valor{environmentName ? ` em "${environmentName}"` : ''}:
          </span>
          {missing.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => onOpenVariables(name)}
              className="px-1.5 py-0.5 rounded border border-warning/40 bg-warning/10 text-warning font-mono hover:bg-warning/20 transition-colors"
              title={`Definir o valor de ${name}`}
            >
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
