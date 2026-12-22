import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { START_EYEBROW } from './startCardStyles';

/** Cabeçalho padrão dos cartões da tela de início: ícone, título e, à direita, um selo ou uma ação. */
export const StartCardHeader: React.FC<{ icon: LucideIcon; title: string; children?: React.ReactNode }> = ({ icon: Icon, title, children }) => (
  <div className="relative shrink-0 min-h-5 flex items-center justify-between gap-2">
    <span className="flex items-center gap-1.5 min-w-0">
      <Icon className="w-3.5 h-3.5 shrink-0 text-primary" aria-hidden="true" />
      <span className={`${START_EYEBROW} truncate`}>{title}</span>
    </span>
    {children}
  </div>
);
