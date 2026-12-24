import React from 'react';
import { Copy, Eraser } from 'lucide-react';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard';
import { IconButton } from '../ui/IconButton';
import { ConsoleBody } from './ConsoleBody';

interface ExecutionConsoleProps {
  /** Título ou abas, à esquerda. */
  heading: React.ReactNode;
  output: string;
  /** Há uma execução em andamento sendo mostrada agora. */
  live: boolean;
  onClear?: () => void;
  /** Botões da tela, antes de copiar e limpar. */
  actions?: React.ReactNode;
  /** Faixa entre o cabeçalho e a saída (ex.: "Vendo um log do histórico"). */
  notice?: React.ReactNode;
  /** Resumo da execução, normalmente um `ExecutionSummary`. */
  summary?: React.ReactNode;
  empty: React.ReactNode;
  /** Quando informado, ocupa o lugar da saída (ex.: a lista do histórico). */
  children?: React.ReactNode;
  className?: string;
}

/** Console de execução de testes (TAUT e Test Runners): mesma moldura, estado ao vivo, copiar, limpar e resumo. */
export const ExecutionConsole: React.FC<ExecutionConsoleProps> = ({
  heading,
  output,
  live,
  onClear,
  actions,
  notice,
  summary,
  empty,
  children,
  className = ''
}) => {
  const { copy, copiedKey } = useCopyToClipboard(2000);
  return (
    <section className={`flex flex-col min-h-0 rounded-xl bg-card border border-border shadow-2xs overflow-hidden ${className}`}>
      <div className="px-3 py-2 bg-muted/40 border-b border-border flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {heading}
          {live && (
            <span role="status" className="flex items-center gap-1.5 text-2xs font-semibold text-success">
              <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
              Ao vivo
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {actions}
          {!children && (
            <>
              <IconButton
                size="sm"
                label={copiedKey === 'output' ? 'Copiado' : 'Copiar a saída'}
                tone={copiedKey === 'output' ? 'active' : 'neutral'}
                icon={<Copy className="w-3.5 h-3.5" />}
                disabled={!output}
                onClick={() => void copy(output, 'output')}
              />
              {onClear && (
                <IconButton size="sm" label="Limpar a saída" icon={<Eraser className="w-3.5 h-3.5" />} disabled={!output} onClick={onClear} />
              )}
            </>
          )}
        </div>
      </div>
      {notice}
      {children ?? (
        <>
          {summary}
          <ConsoleBody
            text={output}
            className="p-3 text-xs bg-background text-foreground/90 whitespace-pre-wrap break-words"
            empty={<div className="h-full flex items-center justify-center text-center font-sans text-xs text-muted-foreground">{empty}</div>}
          />
        </>
      )}
    </section>
  );
};
