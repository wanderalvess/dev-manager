/**
 * Regras da faixa de abas. A aba é só o atalho para uma página: fechar tira da faixa, e a página continua
 * montada como estava, para não perder o que foi digitado nem parar o que está rodando nela.
 */

/** Garante a aba da página; a nova entra logo à direita de `after` (a aba que estava ativa). */
export function addTab(tabs: readonly string[], id: string, after: string): string[] {
  if (tabs.includes(id)) return [...tabs];
  const index = tabs.indexOf(after);
  const next = [...tabs];
  next.splice(index < 0 ? next.length : index + 1, 0, id);
  return next;
}

export interface TabsResult {
  tabs: string[];
  active: string;
}

/** Fecha uma aba. A última não fecha: sempre há uma página aberta. */
export function closeTab(tabs: readonly string[], id: string, active: string): TabsResult {
  const index = tabs.indexOf(id);
  if (index < 0 || tabs.length === 1) return { tabs: [...tabs], active };
  const next = tabs.filter((tab) => tab !== id);
  return { tabs: next, active: active === id ? next[Math.min(index, next.length - 1)] : active };
}

export function closeOtherTabs(tabs: readonly string[], id: string): TabsResult {
  if (!tabs.includes(id)) return { tabs: [...tabs], active: id };
  return { tabs: [id], active: id };
}

export function closeTabsToTheRight(tabs: readonly string[], id: string, active: string): TabsResult {
  const index = tabs.indexOf(id);
  if (index < 0) return { tabs: [...tabs], active };
  const next = tabs.slice(0, index + 1);
  return { tabs: next, active: next.includes(active) ? active : id };
}

/** Leva a aba `id` para a posição da aba `target` (arrastar e soltar). */
export function moveTab(tabs: readonly string[], id: string, target: string): string[] {
  const from = tabs.indexOf(id);
  const to = tabs.indexOf(target);
  if (from < 0 || to < 0 || from === to) return [...tabs];
  const next = tabs.filter((tab) => tab !== id);
  next.splice(to, 0, id);
  return next;
}

/** O que aparece na faixa e o que vai para "+N telas". A ativa nunca fica escondida: toma o último lugar visível. */
export function splitTabs(tabs: readonly string[], active: string, max: number): { visible: string[]; hidden: string[] } {
  const slots = Math.max(1, max);
  let visible = tabs.slice(0, slots);
  if (tabs.includes(active) && !visible.includes(active)) visible = [...tabs.slice(0, slots - 1), active];
  return { visible, hidden: tabs.filter((tab) => !visible.includes(tab)) };
}

/** Lê as abas guardadas na sessão; conteúdo inválido vira lista vazia. */
export function parseStoredTabs(raw: string | null, isKnown: (id: string) => boolean): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.filter((id): id is string => typeof id === 'string' && isKnown(id)))];
  } catch {
    return [];
  }
}
