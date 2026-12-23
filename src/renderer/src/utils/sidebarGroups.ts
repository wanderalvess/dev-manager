/** Regras dos grupos do menu lateral, que abrem e fecham como pastas. */

/** Só guarda o que a pessoa abriu ou fechou; grupo ausente segue o padrão. */
export type OpenGroups = Record<string, boolean>;

interface GroupRef {
  id: string;
  items: ReadonlyArray<{ id: string }>;
}

/** Favoritos existe para acesso de um clique, então nasce aberto; os demais nascem fechados. */
export function isGroupOpen(open: OpenGroups, groupId: string): boolean {
  return open[groupId] ?? groupId === 'favorites';
}

export function findGroupIdOfTab(groups: ReadonlyArray<GroupRef>, tab: string): string | null {
  return groups.find((group) => group.items.some((item) => item.id === tab))?.id ?? null;
}

/** Lê o que foi salvo no navegador; conteúdo inválido vira "nada escolhido". */
export function parseOpenGroups(raw: string | null): OpenGroups {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).filter((entry): entry is [string, boolean] => typeof entry[1] === 'boolean'));
  } catch {
    return {};
  }
}
