export type RoutinesArea = 'routines' | 'objects' | 'services';

const EVENT_NAME = 'hub:routines-area';
const STORAGE_KEY = 'devManager:routines:area';
const AREAS: readonly RoutinesArea[] = ['routines', 'objects', 'services'];
let pending: RoutinesArea | null = null;

/** Abre a tela Rotinas numa área, de qualquer lugar do app (vale também se ela ainda não foi montada). */
export function requestRoutinesArea(area: RoutinesArea): void {
  pending = area;
  window.dispatchEvent(new CustomEvent<RoutinesArea>(EVENT_NAME, { detail: area }));
}

export function onRoutinesAreaRequested(listener: (area: RoutinesArea) => void): () => void {
  const handler = (e: Event) => listener((e as CustomEvent<RoutinesArea>).detail);
  window.addEventListener(EVENT_NAME, handler);
  return () => window.removeEventListener(EVENT_NAME, handler);
}

/** Área pedida por outra tela ou, sem pedido, a última usada (só lê: o initializer do useState roda duas vezes). */
export function initialRoutinesArea(): RoutinesArea {
  if (pending) return pending;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY) as RoutinesArea | null;
    return saved && AREAS.includes(saved) ? saved : 'routines';
  } catch {
    return 'routines';
  }
}

/** Guarda a área em uso e encerra o pedido que a abriu. */
export function rememberRoutinesArea(area: RoutinesArea): void {
  pending = null;
  try {
    window.localStorage.setItem(STORAGE_KEY, area);
  } catch {
    // Sem armazenamento a tela só abre na primeira área
  }
}
