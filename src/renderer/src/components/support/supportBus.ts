import type { SupportTicketType } from '../../../../shared/supportTicket';

const EVENT_NAME = 'hub:open-support';

export interface SupportRequest {
  /** Página em que a pessoa está: já vem escolhida no formulário. */
  page?: string;
  type?: SupportTicketType;
}

/** Pede para abrir "Suporte e feedback" (menu, Header, busca, tela de início e Configurações não conhecem o modal, que mora no App). */
export function requestSupportModal(request: SupportRequest = {}): void {
  window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: request }));
}

export function onSupportModalRequested(listener: (request: SupportRequest) => void): () => void {
  const handler = (event: Event) => listener((event as CustomEvent<SupportRequest>).detail ?? {});
  window.addEventListener(EVENT_NAME, handler);
  return () => window.removeEventListener(EVENT_NAME, handler);
}
