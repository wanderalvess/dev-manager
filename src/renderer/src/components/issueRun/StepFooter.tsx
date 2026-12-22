import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';

export const BTN =
  'h-10 px-4 border border-border rounded-[10px] bg-card hover:bg-muted text-sm font-medium text-foreground flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
export const BTN_PRIMARY =
  'h-10 px-4 rounded-[10px] bg-primary text-primary-foreground hover:bg-primary/90 text-sm font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

/**
 * Rodapé de uma etapa: Voltar à esquerda; à direita, um texto de apoio e as ações. O botão principal é o `next`.
 * `extra` entra antes do botão principal (ex.: "Pular, já está instalada").
 */
export const StepFooter: React.FC<{
  onBack?: () => void;
  backLabel?: string;
  hint?: React.ReactNode;
  extra?: React.ReactNode;
  nextLabel?: string;
  nextIcon?: React.ReactNode;
  onNext?: () => void;
  nextDisabled?: boolean;
  /** Há algo mais importante a fazer antes: o botão perde o destaque, mas continua disponível. */
  nextSecondary?: boolean;
}> = ({ onBack, backLabel = 'Voltar', hint, extra, nextLabel, nextIcon, onNext, nextDisabled, nextSecondary }) => (
  <footer className="shrink-0 px-8 py-3.5 border-t border-border bg-card flex items-center justify-between gap-4">
    {onBack ? (
      <button type="button" className={`${BTN} border-transparent bg-transparent text-muted-foreground`} onClick={onBack}>
        <ArrowLeft className="w-4 h-4" /> {backLabel}
      </button>
    ) : (
      <span />
    )}
    <div className="flex items-center gap-3">
      {hint && <span className="text-sm text-muted-foreground">{hint}</span>}
      {extra}
      {nextLabel && (
        <button type="button" className={nextSecondary ? BTN : BTN_PRIMARY} disabled={nextDisabled} onClick={onNext}>
          {nextLabel} {nextIcon ?? <ArrowRight className="w-4 h-4" />}
        </button>
      )}
    </div>
  </footer>
);
