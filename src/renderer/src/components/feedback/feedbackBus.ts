const EVENT_NAME = 'hub:open-feedback';

/** Pede para abrir a tela de feedback (Header, tela de início e Ajuda não conhecem o modal, que mora no App). */
export function requestFeedbackModal(): void {
  window.dispatchEvent(new CustomEvent(EVENT_NAME));
}

export function onFeedbackModalRequested(listener: () => void): () => void {
  window.addEventListener(EVENT_NAME, listener);
  return () => window.removeEventListener(EVENT_NAME, listener);
}
