type PageRefreshHandler = () => unknown;

const handlers = new Map<string, PageRefreshHandler>();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** A tela registra como relê os próprios dados; o botão Recarregar do topo não conhece as páginas. */
export function registerPageRefresh(tab: string, handler: PageRefreshHandler): () => void {
  handlers.set(tab, handler);
  notify();
  return () => {
    if (handlers.get(tab) !== handler) return;
    handlers.delete(tab);
    notify();
  };
}

/** A tela tem recarga própria? Sem ela, o botão do topo só relê serviços e repositórios. */
export const hasPageRefresh = (tab: string): boolean => handlers.has(tab);

/** Avisa quando uma tela entra ou sai do registro (ela só se registra depois de montar). */
export function onPageRefreshChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Relê os dados da tela aberta. Uma falha aqui é da tela, e não pode travar o recarregar geral. */
export async function runPageRefresh(tab: string): Promise<void> {
  try {
    await handlers.get(tab)?.();
  } catch (err) {
    console.warn(`[App] Erro ao recarregar os dados da tela "${tab}":`, err);
  }
}
