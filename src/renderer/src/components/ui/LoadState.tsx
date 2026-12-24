import React from 'react';
import { AlertTriangle, Loader2, RotateCw, type LucideIcon } from 'lucide-react';
import { HexIcon } from './HexIcon';

export const UI_BUTTON_CLASS =
  'h-9 px-3 rounded-lg border border-border bg-card hover:bg-muted text-[13px] font-medium text-foreground transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
export const UI_PRIMARY_BUTTON_CLASS =
  'h-9 px-3 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-[13px] font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: React.ReactNode;
  /** O próximo passo, em uma frase. */
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

/** Nada para mostrar ainda (ou nada com este filtro): diz o que falta e oferece o próximo passo. */
export const EmptyState: React.FC<EmptyStateProps> = ({ icon, title, description, action, className = '' }) => (
  <div className={`flex flex-col items-center justify-center text-center gap-2 px-6 py-10 ${className}`}>
    {icon && <HexIcon icon={icon} className="w-12 h-14 mb-1" />}
    <p className="text-sm font-semibold text-foreground">{title}</p>
    {description && <p className="text-xs leading-relaxed text-muted-foreground max-w-md">{description}</p>}
    {action && <div className="mt-2 flex flex-wrap items-center justify-center gap-2">{action}</div>}
  </div>
);

interface LoadStateProps {
  loading?: boolean;
  loadingLabel?: string;
  /** Mensagem do erro. Falha nunca vira lista vazia: aparece aqui, com como tentar de novo. */
  error?: string | null;
  errorTitle?: string;
  onRetry?: () => void;
  /** Mostrado quando `isEmpty`, normalmente um `EmptyState`. */
  empty?: React.ReactNode;
  isEmpty?: boolean;
  className?: string;
  children?: React.ReactNode;
}

/** Os quatro estados de uma área que carrega dados, nesta ordem: erro, carregando, vazio e conteúdo. */
export const LoadState: React.FC<LoadStateProps> = ({
  loading,
  loadingLabel = 'Carregando…',
  error,
  errorTitle = 'Não foi possível carregar',
  onRetry,
  empty,
  isEmpty,
  className = '',
  children
}) => {
  if (error) {
    return (
      <div role="alert" className={`flex flex-col items-center justify-center text-center gap-2 px-6 py-10 ${className}`}>
        <AlertTriangle className="w-6 h-6 text-danger" aria-hidden="true" />
        <p className="text-sm font-semibold text-foreground">{errorTitle}</p>
        <p className="text-xs leading-relaxed text-muted-foreground max-w-xl break-words whitespace-pre-wrap">{error}</p>
        {onRetry && (
          <button type="button" onClick={onRetry} disabled={loading} className={`${UI_BUTTON_CLASS} mt-2`}>
            <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Tentar de novo
          </button>
        )}
      </div>
    );
  }
  if (loading && isEmpty !== false) {
    return (
      <div role="status" className={`flex items-center justify-center gap-2 px-6 py-10 text-xs text-muted-foreground ${className}`}>
        <Loader2 className="w-4 h-4 animate-spin text-primary" aria-hidden="true" />
        {loadingLabel}
      </div>
    );
  }
  return <>{isEmpty ? empty : children}</>;
};
