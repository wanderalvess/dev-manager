const EVENT_NAME = 'hub:git-repo';
let pending: string | null = null;

/** Abre a tela Git já neste repositório, de qualquer lugar do app (vale também se ela ainda não foi montada). */
export function requestGitRepo(repoPath: string): void {
  pending = repoPath;
  window.dispatchEvent(new CustomEvent<string>(EVENT_NAME, { detail: repoPath }));
}

/** Entrega o pedido que chegou antes de a tela montar e os seguintes. Devolve como parar de escutar. */
export function onGitRepoRequested(listener: (repoPath: string) => void): () => void {
  const deliver = (repoPath: string) => {
    pending = null;
    listener(repoPath);
  };
  const handler = (e: Event) => deliver((e as CustomEvent<string>).detail);
  window.addEventListener(EVENT_NAME, handler);
  if (pending !== null) deliver(pending);
  return () => window.removeEventListener(EVENT_NAME, handler);
}
