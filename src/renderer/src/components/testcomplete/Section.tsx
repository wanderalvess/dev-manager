import React from 'react';
import { SECTION_TITLE_CLASS } from '../ui/PageHeader';

export const TABLE_CLASS = 'w-full text-xs text-left border-collapse';
export const TH_CLASS = 'py-2 px-3 font-semibold text-muted-foreground';
export const TD_CLASS = 'py-2 px-3 align-top border-t border-border/60';
/** Mensagem do log pode ter centenas de caracteres sem espaço; numa tabela, `break-words` não basta e a página alarga. */
export const LONG_TEXT_CLASS = '[overflow-wrap:anywhere]';
export const BUTTON_CLASS =
  'h-8 px-3 border border-border rounded-[8px] bg-card hover:bg-muted text-xs font-medium text-foreground inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
export const PRIMARY_BUTTON_CLASS =
  'h-9 px-4 rounded-[8px] bg-primary text-primary-foreground text-sm font-semibold inline-flex items-center gap-2 transition-opacity hover:opacity-90 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

interface SectionProps {
  title: string;
  hint?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

export const Section: React.FC<SectionProps> = ({ title, hint, actions, className = '', children }) => (
  <section className={`rounded-xl bg-card border border-border p-4 min-w-0 ${className}`}>
    <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
      <div className="min-w-0">
        <h2 className={SECTION_TITLE_CLASS}>{title}</h2>
        {hint && <p className="text-xs text-muted-foreground mt-0.5">{hint}</p>}
      </div>
      {actions}
    </div>
    {children}
  </section>
);
