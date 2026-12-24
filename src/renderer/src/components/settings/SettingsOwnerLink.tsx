import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { SETTINGS_BUTTON_CLASS } from './SettingsCard';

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
  <div id={id} className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
    <div className="min-w-0 flex-1 basis-48">
      <p className="text-[13px] font-semibold text-foreground">{label}</p>
      <p className="text-[13px] text-foreground break-words">{value}</p>
      {hint && <p className="mt-0.5 max-w-prose text-xs leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
    <button type="button" onClick={onAction} className={SETTINGS_BUTTON_CLASS}>
      {actionLabel}
      <ArrowUpRight className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
    </button>
  </div>
);
