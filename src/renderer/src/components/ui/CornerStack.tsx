import React from 'react';
import { LAYER } from './layers';

/** Canto inferior direito: avisos rápidos e aviso de atualização empilhados, sem um cobrir o outro nem travar a tela embaixo. */
export const CornerStack: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className={`fixed bottom-4 right-4 ${LAYER.toast} max-w-[calc(100vw-2rem)] flex flex-col items-end gap-2 pointer-events-none`}>
    {children}
  </div>
);
