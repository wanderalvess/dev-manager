const EVENT_NAME = 'hub:open-support-ticket';

/** Pede para abrir a tela de chamado, já na página em que a pessoa está (o modal mora no App). */
export function requestSupportTicketModal(currentPage: string): void {
  window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: currentPage }));
}

export function onSupportTicketModalRequested(listener: (currentPage: string) => void): () => void {
  const handler = (event: Event) => listener(String((event as CustomEvent<string>).detail ?? ''));
  window.addEventListener(EVENT_NAME, handler);
  return () => window.removeEventListener(EVENT_NAME, handler);
}
