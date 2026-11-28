import type { KbDivergencePair } from '../../../shared/knowledgeBaseTypes';

export type DivergenceFilter = 'all' | KbDivergencePair['status'];

export const DIVERGENCE_STATUS_LABEL: Record<KbDivergencePair['status'], string> = {
  diverges: 'Diverge',
  review: 'Revisar',
  aligned: 'Alinhado'
};

const STATUS_ORDER: Record<KbDivergencePair['status'], number> = { diverges: 0, review: 1, aligned: 2 };

/** Do mais divergente ao mais alinhado; no mesmo status, a menor similaridade primeiro. */
export function sortPairs(pairs: readonly KbDivergencePair[]): KbDivergencePair[] {
  return [...pairs].sort(
    (a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.similarity - b.similarity
  );
}

export function filterPairs(pairs: readonly KbDivergencePair[], filter: DivergenceFilter): KbDivergencePair[] {
  return filter === 'all' ? [...pairs] : pairs.filter((p) => p.status === filter);
}

/** "winthor-produto:mapeamento-api-x.md" → "mapeamento-api-x". */
export function shortDocName(externalId: string): string {
  const file = externalId.split(':').pop() ?? externalId;
  return file.replace(/\.md$/i, '');
}

export function formatSimilarity(similarity: number): string {
  return `${Math.round(similarity * 100)}%`;
}

/** Rotas aparecem primeiro: são o sinal mais forte de que o TDN e o código descrevem endpoints diferentes. */
export function routesFirst(items: readonly string[]): string[] {
  return [...items].sort((a, b) => Number(b.startsWith('/')) - Number(a.startsWith('/')));
}

/** Rotas só de um lado, divididas por lado, para o resumo "o TDN cita X, o código não". */
export function routeDifferences(pair: KbDivergencePair): { onlyInCode: string[]; onlyInTdn: string[] } {
  return {
    onlyInCode: pair.onlyInCode.filter((i) => i.startsWith('/')),
    onlyInTdn: pair.onlyInTdn.filter((i) => i.startsWith('/'))
  };
}

/** Campos informativos que o TDN documenta e o código não devolve (ex.: detailedmessage). */
export function tdnOnlyInformative(pair: KbDivergencePair): string[] {
  return pair.informativeOnlyInTdn ?? [];
}

export function countByStatus(pairs: readonly KbDivergencePair[]): Record<KbDivergencePair['status'], number> {
  const counts = { diverges: 0, review: 0, aligned: 0 };
  for (const p of pairs) counts[p.status] += 1;
  return counts;
}
