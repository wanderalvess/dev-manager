import React, { useEffect, useState } from 'react';
import { LifeBuoy } from 'lucide-react';
import { SUPPORT_GENERAL_MODULE, type SupportEnvironment, type SupportTicketInput } from '../../../../shared/supportTicket';
import { Modal } from '../ui/Modal';
import { showNotice } from '../ui/confirmService';
import { showToast } from '../ToastHost';
import { FEEDBACK_MODULE_OPTIONS, feedbackModuleLabel } from '../feedback/feedbackModules';
import { SupportTicketForm } from './SupportTicketForm';
import { onSupportTicketModalRequested } from './supportTicketBus';

const AUTHOR_KEY = 'hub-support-ticket-author';

interface Author {
  name: string;
  contact: string;
}

function readAuthor(): Author {
  try {
    const saved = JSON.parse(localStorage.getItem(AUTHOR_KEY) || '{}');
    return { name: String(saved?.name ?? ''), contact: String(saved?.contact ?? '') };
  } catch {
    return { name: '', contact: '' };
  }
}

function saveAuthor(author: Author): void {
  try {
    localStorage.setItem(AUTHOR_KEY, JSON.stringify(author));
  } catch {
    // Só evita digitar de novo na próxima vez
  }
}

/** O Electron embrulha o erro do processo principal em "Error invoking remote method…". */
const errorText = (err: unknown): string =>
  err instanceof Error ? err.message.replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '') : 'Não foi possível enviar o chamado.';

/** Tela de chamado, aberta pelo Header. Em falha continua aberta, com o que a pessoa escreveu. */
export const SupportTicketModal: React.FC = () => {
  const [opened, setOpened] = useState<{ module: string; environment: SupportEnvironment } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(
    () =>
      onSupportTicketModalRequested((page) => {
        const module = FEEDBACK_MODULE_OPTIONS.some((o) => o.id === page) ? page : SUPPORT_GENERAL_MODULE;
        window.electronAPI
          .getSupportTicketState()
          .then(({ environment }) => setOpened({ module, environment }))
          .catch((err) => showToast(errorText(err), 'error'));
      }),
    []
  );

  const handleSubmit = async (input: SupportTicketInput) => {
    setBusy(true);
    try {
      const { protocol } = await window.electronAPI.submitSupportTicket(input, feedbackModuleLabel(input.module));
      saveAuthor({ name: input.name.trim(), contact: input.contact?.trim() ?? '' });
      setOpened(null);
      void showNotice({ tone: 'primary', title: 'Chamado enviado', message: `Protocolo ${protocol}. Cite esse número se precisar falar sobre ele.` });
    } catch (err) {
      showToast(errorText(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const author = readAuthor();

  return (
    <Modal
      open={!!opened}
      onClose={() => setOpened(null)}
      title="Abrir chamado"
      icon={<LifeBuoy className="w-5 h-5 text-primary" />}
      closeOnBackdrop={false}
      closeOnEscape={false}
      dismissible={!busy}
      zIndexClass="z-10004"
    >
      {opened && (
        <SupportTicketForm
          initialModule={opened.module}
          initialName={author.name}
          initialContact={author.contact}
          environment={opened.environment}
          busy={busy}
          onSubmit={(input) => void handleSubmit(input)}
        />
      )}
    </Modal>
  );
};
