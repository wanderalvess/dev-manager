import React, { useRef } from 'react';
import { CheckCircle2, CircleDashed, Loader2, MinusCircle, XCircle } from 'lucide-react';
import { useVirtualScroll } from '../../hooks/useVirtualScroll';
import { stepOutcome, stepTitle, summarizeScript, type ScriptStep, type ScriptStepStatus } from '../../utils/scriptSteps';

interface ScriptResultListProps {
  steps: ScriptStep[];
  selected: number;
  isExecuting: boolean;
  onSelect: (index: number) => void;
  /** Segue o script a partir do primeiro comando que não rodou. */
  onContinue: (from: number) => void;
}

const ITEM_HEIGHT = 46;

const ICONS: Record<ScriptStepStatus, { icon: React.ComponentType<{ className?: string }>; tone: string }> = {
  waiting: { icon: CircleDashed, tone: 'text-muted-foreground' },
  running: { icon: Loader2, tone: 'text-primary animate-spin' },
  ok: { icon: CheckCircle2, tone: 'text-success' },
  error: { icon: XCircle, tone: 'text-danger' },
  skipped: { icon: MinusCircle, tone: 'text-muted-foreground' }
};

/** Os comandos do último script, cada um com o que devolveu. Escolher um leva o resultado dele para a grade. */
export const ScriptResultList: React.FC<ScriptResultListProps> = ({ steps, selected, isExecuting, onSelect, onContinue }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { virtualItems, totalHeight, offsetY, isVirtual, onScroll, setContainerRef } = useVirtualScroll(containerRef, { itemCount: steps.length, itemHeight: ITEM_HEIGHT, overscan: 8 });
  const { total, done, failed, skipped, running, timeMs } = summarizeScript(steps);
  const next = steps.findIndex((s) => s.status === 'skipped');
  const visible = isVirtual ? virtualItems.map((v) => v.index) : steps.map((_, i) => i);

  return (
    <nav aria-label="Comandos do script" className="w-64 shrink-0 border-r border-border bg-card/40 flex flex-col min-h-0">
      <div role="status" className="px-3 py-2 border-b border-border text-2xs space-y-1.5">
        <p className="font-semibold text-foreground">{running ? `Executando ${running} de ${total}` : `Script de ${total} comandos`}</p>
        {!running && (
          <p className="text-muted-foreground">
            {done} {done === 1 ? 'concluído' : 'concluídos'}
            {failed > 0 && <span className="text-danger font-semibold"> · {failed} com erro</span>}
            {skipped > 0 && ` · ${skipped} não ${skipped === 1 ? 'executado' : 'executados'}`}
            {` · ${timeMs.toLocaleString('pt-BR')} ms`}
          </p>
        )}
        {!isExecuting && skipped > 0 && (
          <button type="button" onClick={() => onContinue(next)} className="px-2 py-1 rounded-md border border-border bg-card hover:bg-accent font-semibold text-foreground cursor-pointer">
            Continuar do comando {next + 1}
          </button>
        )}
      </div>
      <div ref={setContainerRef} onScroll={onScroll} className="flex-1 min-h-0 overflow-y-auto">
        <div style={isVirtual ? { height: totalHeight, paddingTop: offsetY, boxSizing: 'border-box' } : undefined}>
          {visible.map((i) => {
            const step = steps[i];
            const { icon: Icon, tone } = ICONS[step.status];
            return (
              <button
                key={i}
                type="button"
                disabled={isExecuting || !step.result}
                aria-current={i === selected || undefined}
                onClick={() => onSelect(i)}
                title={step.sql.slice(0, 600)}
                style={{ height: ITEM_HEIGHT }}
                className={`w-full px-3 flex items-center gap-2 text-left border-b border-border/40 enabled:cursor-pointer enabled:hover:bg-accent ${i === selected && !isExecuting ? 'bg-primary/15' : ''}`}
              >
                <Icon className={`w-3.5 h-3.5 shrink-0 ${tone}`} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-mono text-2xs text-foreground">
                    {i + 1}. {stepTitle(step.sql)}
                  </span>
                  <span className={`block truncate text-2xs ${step.status === 'error' ? 'text-danger' : 'text-muted-foreground'}`}>
                    {stepOutcome(step)}
                    {step.status === 'ok' && step.result ? ` · ${step.result.executionTimeMs} ms` : ''}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
};
