import { describe, expect, it } from 'vitest';
import type { KbDivergencePair, KbDivergenceReport } from '../../../shared/knowledgeBaseTypes';
import { buildLinkRows, countLinkRows, filterLinkRows, suggestTdnQuery, tdnName } from './kbLinksView';

const pair = (code: string, tdn: string): KbDivergencePair => ({
  code: { id: `c-${code}`, externalId: code, title: code.split(':')[1].replace('.md', '') },
  tdn: { id: `t-${tdn}`, externalId: tdn, title: tdn },
  shared: 1,
  similarity: 0.5,
  status: 'review',
  onlyInCode: [],
  onlyInTdn: []
});

const report = (pairs: KbDivergencePair[], unlinked: string[]): KbDivergenceReport => ({
  pairCount: pairs.length,
  diverging: 0,
  review: pairs.length,
  aligned: 0,
  pairs,
  unlinkedCodeCount: unlinked.length,
  unlinkedCode: unlinked
});

describe('buildLinkRows', () => {
  it('sem mapa local, reflete o servidor: ligados e sem vínculo, nada pendente', () => {
    const rows = buildLinkRows(report([pair('m:a.md', 'A.txt')], ['m:b.md']), {});
    expect(rows.map((r) => [r.code, r.tdnLocal, r.pending])).toEqual([
      ['m:a.md', ['A.txt'], false],
      ['m:b.md', [], false]
    ]);
  });

  it('mapa local diferente do servidor deixa a linha pendente de importação', () => {
    const rows = buildLinkRows(report([pair('m:a.md', 'A.txt')], ['m:b.md']), { 'm:a.md': ['B.txt'], 'm:b.md': ['C.txt'] });
    const byCode = Object.fromEntries(rows.map((r) => [r.code, r]));
    expect(byCode['m:a.md'].pending).toBe(true);
    expect(byCode['m:b.md'].pending).toBe(true);
    expect(byCode['m:b.md'].tdnLocal).toEqual(['C.txt']);
  });

  it('vínculo desfeito no mapa (entrada vazia) de um par do servidor fica pendente', () => {
    const rows = buildLinkRows(report([pair('m:a.md', 'A.txt')], []), { 'm:a.md': [] });
    expect(rows[0]).toMatchObject({ tdnLocal: [], pending: true });
  });

  it('filtra e conta por aba', () => {
    const rows = buildLinkRows(report([pair('m:a.md', 'A.txt')], ['m:b.md']), { 'm:b.md': ['C.txt'] });
    expect(countLinkRows(rows)).toEqual({ linked: 2, unlinked: 0, pending: 1 });
    expect(filterLinkRows(rows, 'pending').map((r) => r.code)).toEqual(['m:b.md']);
  });
});

describe('nomes e sugestão de busca', () => {
  it('tdnName tira pasta e extensão', () => {
    expect(tdnName('docs/Documentações TDN/Rotina 2014.txt')).toBe('Rotina 2014');
  });
  it('suggestTdnQuery tira prefixos e hifens', () => {
    expect(suggestTdnQuery('winthor-preco:mapeamento-api-preco-fixo.md')).toBe('preco fixo');
  });
});
