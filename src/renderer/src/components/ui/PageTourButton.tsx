import React from 'react';
import { Compass } from 'lucide-react';
import { IconButton } from './IconButton';

/** Abre o tour da tela. O `PageHeader` já o desenha com `onOpenTour`; use avulso só onde não há cabeçalho de página. */
export const PageTourButton: React.FC<{ onClick: () => void; className?: string }> = ({ onClick, className }) => (
  <IconButton label="Ver o tour desta tela" icon={<Compass className="w-4 h-4" />} onClick={onClick} className={className} />
);
