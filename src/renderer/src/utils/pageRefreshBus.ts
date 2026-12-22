type PageRefreshHandler = () => unknown;

const handlers = new Map<string, PageRefreshHandler>();

/** A tela registra como relê os próprios dados; o botão Recarregar do topo não conhece as páginas. */
export function registerPageRefresh(tab: string, handler: PageRefreshHandler): () => void {
  handlers.set(tab, handler);
  return () => {
    if (handlers.get(tab) === handler) handlers.delete(tab);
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
