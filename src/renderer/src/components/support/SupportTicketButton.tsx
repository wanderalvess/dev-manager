import React, { useEffect, useState } from 'react';
import { LifeBuoy } from 'lucide-react';
import { IconButton } from '../ui/IconButton';
import { requestSupportTicketModal } from './supportTicketBus';

/** Botão do Header. Some quando a instalação não tem canal de chamados, para não abrir um formulário que não envia. */
export const SupportTicketButton: React.FC<{ currentPage: string }> = ({ currentPage }) => {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    let alive = true;
    window.electronAPI
      ?.getSupportTicketState?.()
      .then((state) => alive && setAvailable(state.available))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  if (!available) return null;
  return <IconButton onClick={() => requestSupportTicketModal(currentPage)} label="Abrir chamado" icon={<LifeBuoy className="w-4 h-4" />} />;
};
