import { describe, expect, it } from 'vitest';
import type { KbDivergencePair } from '../../../shared/knowledgeBaseTypes';
import {
  countByStatus,
  filterPairs,
  formatSimilarity,
  routeDifferences,
  routesFirst,
  shortDocName,
  sortPairs
} from './kbDivergenceView';

const ref = (id: string) => ({ id, externalId: id, title: id });
const pair = (over: Partial<KbDivergencePair>): KbDivergencePair => ({
  code: ref('mod:mapeamento-api-a.md'),
  tdn: ref('docs/TDN A.txt'),
  shared: 1,
  similarity: 0.5,
  status: 'review',
  onlyInCode: [],
  onlyInTdn: [],
  ...over
});

describe('kbDivergenceView', () => {
  it('ordena do mais divergente ao mais alinhado e, no mesmo status, pela menor similaridade', () => {
    const sorted = sortPairs([
      pair({ status: 'aligned', similarity: 0.9 }),
      pair({ status: 'review', similarity: 0.6 }),
      pair({ status: 'diverges', similarity: 0.1 }),
      pair({ status: 'review', similarity: 0.4 })
    ]);
    expect(sorted.map((p) => `${p.status}:${p.similarity}`)).toEqual(['diverges:0.1', 'review:0.4', 'review:0.6', 'aligned:0.9']);
  });

  it('filtra por status e conta por status', () => {
    const pairs = [pair({ status: 'aligned' }), pair({ status: 'review' }), pair({ status: 'review' })];
    expect(filterPairs(pairs, 'review')).toHaveLength(2);
    expect(filterPairs(pairs, 'all')).toHaveLength(3);
    expect(countByStatus(pairs)).toEqual({ diverges: 0, review: 2, aligned: 1 });
  });

  it('formata nome e similaridade', () => {
    expect(shortDocName('winthor-produto:mapeamento-api-x.md')).toBe('mapeamento-api-x');
    expect(formatSimilarity(0.857)).toBe('86%');
  });

  it('põe rotas primeiro e separa as rotas de cada lado', () => {
    expect(routesFirst(['campo', '/winthor/x', 'outro'])).toEqual(['/winthor/x', 'campo', 'outro']);
    const diff = routeDifferences(pair({ onlyInCode: ['a', '/r1'], onlyInTdn: ['/r2', 'b'] }));
    expect(diff).toEqual({ onlyInCode: ['/r1'], onlyInTdn: ['/r2'] });
  });
});
