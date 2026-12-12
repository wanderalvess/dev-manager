/** Perguntas que o chat da documentação não soube responder, guardadas neste computador para virar "falta documentar". */
export interface UnansweredQuestion {
  question: string;
  /** Onde se procurou (`mine`, `shared`, `code`, `tdn`). */
  scope: string;
  at: string;
  /** Quantas vezes a mesma pergunta ficou sem resposta. */
  count: number;
}

export const UNANSWERED_STORAGE_KEY = 'devManager:docs:unanswered';
const MAX_ITEMS = 100;

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const normalize = (q: string): string => q.trim().toLowerCase().replace(/\s+/g, ' ');

export function loadUnanswered(storage: StorageLike = localStorage): UnansweredQuestion[] {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(UNANSWERED_STORAGE_KEY) ?? '[]');
    return Array.isArray(parsed)
      ? parsed.filter((x): x is UnansweredQuestion => !!x && typeof x.question === 'string' && typeof x.scope === 'string' && typeof x.at === 'string' && typeof x.count === 'number')
      : [];
  } catch {
    return [];
  }
}

/** Soma 1 se a pergunta (sem distinguir maiúsculas ou espaços) já está na lista; senão a põe no topo. Guarda no máximo 100. */
export function recordUnanswered(question: string, scope: string, storage: StorageLike = localStorage, now: Date = new Date()): UnansweredQuestion[] {
  const text = question.trim();
  if (!text) return loadUnanswered(storage);
  const list = loadUnanswered(storage);
  const key = normalize(text);
  const existing = list.find((q) => normalize(q.question) === key && q.scope === scope);
  const next = existing
    ? [{ ...existing, count: existing.count + 1, at: now.toISOString() }, ...list.filter((q) => q !== existing)]
    : [{ question: text, scope, at: now.toISOString(), count: 1 }, ...list];
  const kept = next.slice(0, MAX_ITEMS);
  try {
    storage.setItem(UNANSWERED_STORAGE_KEY, JSON.stringify(kept));
  } catch {
    /* sem espaço ou storage indisponível: a lista só não persiste */
  }
  return kept;
}

export function clearUnanswered(storage: StorageLike = localStorage): void {
  try {
    storage.removeItem(UNANSWERED_STORAGE_KEY);
  } catch {
    /* nada a limpar */
  }
}
