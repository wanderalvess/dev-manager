import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { START_TITLE } from './startCardStyles';

/** Cabeçalho padrão dos cartões da tela de início: ícone, título e, à direita, um selo ou uma ação. */
export const StartCardHeader: React.FC<{ icon: LucideIcon; title: string; children?: React.ReactNode }> = ({ icon: Icon, title, children }) => (
  <div className="relative shrink-0 min-h-5 flex items-center justify-between gap-2">
    <span className="flex items-center gap-2 min-w-0">
      <Icon className="w-4 h-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <h2 className={`m-0 ${START_TITLE} truncate`}>{title}</h2>
    </span>
    {children}
  </div>
);
