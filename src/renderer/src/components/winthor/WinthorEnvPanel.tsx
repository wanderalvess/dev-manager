import React from 'react';

export const ENV_BTN =
  'inline-flex items-center gap-1.5 px-3 h-9 bg-card hover:bg-muted border border-border text-foreground rounded-[10px] text-sm font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-default';
export const ENV_PRIMARY =
  'inline-flex items-center gap-1.5 px-4 h-9 bg-primary hover:bg-primary/90 text-primary-foreground rounded-[10px] text-sm font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-default';

/** Moldura de um ambiente na tela Ambiente WinThor: o nome, as ações dele e o conteúdo. */
export const WinthorEnvPanel: React.FC<{ title: string; actions: React.ReactNode; children: React.ReactNode }> = ({ title, actions, children }) => (
  <section aria-label={title} className="min-w-0 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <h2 className="text-base font-bold text-foreground">{title}</h2>
      <div className="flex flex-wrap items-center gap-2">{actions}</div>
    </div>
    {children}
  </section>
);
