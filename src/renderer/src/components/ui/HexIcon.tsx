import React from 'react';
import type { LucideIcon } from 'lucide-react';

/** Ícone numa célula da colmeia do Hub (o mesmo hexágono do logo, da abertura e da tela de início). Decorativo. */
export const HexIcon: React.FC<{ icon: LucideIcon; className?: string }> = ({ icon: Icon, className = 'w-9 h-10' }) => (
  <span aria-hidden="true" className={`relative shrink-0 inline-flex items-center justify-center text-primary ${className}`}>
    <svg viewBox="0 0 46.8 54" className="absolute inset-0 w-full h-full">
      <path d="M23.4 1 45.8 14v26L23.4 53 1 40V14Z" className="fill-primary/10 stroke-primary/35" strokeWidth="1.5" strokeLinejoin="round" />
      {/* Aresta de cima do cubo: lê como face iluminada, não como selo chapado */}
      <path d="M1 14 23.4 27 45.8 14 23.4 1Z" className="fill-primary/10" />
    </svg>
    <Icon className="relative w-[18px] h-[18px]" />
  </span>
);
