const sameValue = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** Chaves de primeiro nível com valor diferente entre as duas configurações. */
function changedKeys(saved: Record<string, unknown>, draft: Record<string, unknown>): string[] {
  const keys = new Set([...Object.keys(saved), ...Object.keys(draft)]);
  return [...keys].filter((key) => !sameValue(saved[key], draft[key]));
}

/** Quantas chaves de primeiro nível mudaram entre o salvo e o rascunho (uma lista editada conta uma vez). */
export function countChangedSettingsKeys(saved: Record<string, unknown>, draft: Record<string, unknown>): number {
  return changedKeys(saved, draft).length;
}

/** `undefined` some no JSON da ida ao backend: o valor apagado na tela precisa ir como vazio do mesmo tipo. */
function emptyLike(savedValue: unknown): unknown {
  if (Array.isArray(savedValue)) return [];
  if (typeof savedValue === 'string') return '';
  if (savedValue && typeof savedValue === 'object') return {};
  return null;
}

/** Só o que a pessoa mudou desde o último carregamento: o resto pode ter sido gravado por outra tela. */
export function pickChangedSettings<T extends object>(saved: T, draft: T): Partial<T> {
  const from = saved as Record<string, unknown>;
  const to = draft as Record<string, unknown>;
  const patch: Record<string, unknown> = {};
  for (const key of changedKeys(from, to)) patch[key] = to[key] === undefined ? emptyLike(from[key]) : to[key];
  return patch as Partial<T>;
}

/** Traz para o rascunho o que mudou no disco, sem tocar nas chaves que a pessoa editou (as diferentes de `base`). */
export function mergeFromDisk<T extends object>(draft: T, base: T, fresh: T): T {
  const current = draft as Record<string, unknown>;
  const merged: Record<string, unknown> = { ...(fresh as Record<string, unknown>) };
  for (const key of changedKeys(base as Record<string, unknown>, current)) {
    if (current[key] === undefined) delete merged[key];
    else merged[key] = current[key];
  }
  return merged as T;
}
