import React from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';

interface QualitySettingsErrorProps {
  error: string;
  onRetry: () => void;
  title?: string;
}

/** Faixa de leitura que falhou, com o que tentar; o resto da tela segue utilizável. */
export const QualitySettingsError: React.FC<QualitySettingsErrorProps> = ({
  error,
  onRetry,
  title = 'Não foi possível ler as configurações.'
}) => (
  <div role="alert" className="shrink-0 rounded-lg bg-danger/10 px-3 py-2 text-xs text-foreground flex flex-wrap items-center gap-x-3 gap-y-1.5">
    <AlertTriangle className="w-4 h-4 text-danger shrink-0" aria-hidden="true" />
    <span className="font-semibold">{title}</span>
    <span className="text-muted-foreground min-w-0 break-words">{error}</span>
    <button type="button" onClick={() => void onRetry()} className="ml-auto font-semibold text-primary hover:underline flex items-center gap-1 cursor-pointer">
      <RotateCw className="w-3 h-3" />
      Tentar de novo
    </button>
  </div>
);
