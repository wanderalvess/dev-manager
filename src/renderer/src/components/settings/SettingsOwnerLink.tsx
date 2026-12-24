import React from 'react';
import { ArrowUpRight } from 'lucide-react';

interface SettingsOwnerLinkProps {
  label: React.ReactNode;
  /** Valor atual, só para leitura. */
  value: React.ReactNode;
  hint?: React.ReactNode;
  /** "Abrir APM", "Alterar em Karaf". */
  actionLabel: string;
  onAction: () => void;
  id?: string;
}

/** Ajuste que tem outro dono: mostra o valor atual e leva até lá. Cada ajuste é editável em um lugar só. */
export const SettingsOwnerLink: React.FC<SettingsOwnerLinkProps> = ({ label, value, hint, actionLabel, onAction, id }) => (
  <div id={id} className="space-y-1.5 min-w-0">
    <span className="block text-[13px] font-semibold text-foreground">{label}</span>
    <div className="min-h-9 rounded-lg border border-dashed border-border px-3 py-1.5 flex items-center justify-between gap-3">
      <span className="text-sm text-foreground min-w-0 truncate">{value}</span>
      <button
        type="button"
        onClick={onAction}
        className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
      >
        {actionLabel}
        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
    {hint && <p className="text-xs text-muted-foreground leading-relaxed">{hint}</p>}
  </div>
);
