import { describe, expect, it } from 'vitest';
import type { KbDivergencePair, KbDivergenceReport } from '../../../shared/knowledgeBaseTypes';
import { buildCoverage, codeModule, NO_MODULE } from './kbCoverageView';

const pair = (code: string, tdn: string, status: KbDivergencePair['status'], module?: string): KbDivergencePair => ({
  code: { id: code, externalId: code, title: code, module },
  tdn: { id: tdn, externalId: tdn, title: tdn },
  shared: 1,
  similarity: 0.5,
  status,
  onlyInCode: [],
  onlyInTdn: []
});

const report = (pairs: KbDivergencePair[], unlinkedCode: string[], unlinkedCodeCount = unlinkedCode.length): KbDivergenceReport => ({
  pairCount: pairs.length,
  diverging: 0,
  review: 0,
  aligned: 0,
  pairs,
  unlinkedCodeCount,
  unlinkedCode
});

describe('codeModule', () => {
  it('usa o campo module, o prefixo do id ou um rótulo padrão', () => {
    expect(codeModule('x:a.md', 'preco')).toBe('preco');
    expect(codeModule('estoque:a.md')).toBe('estoque');
    expect(codeModule('a.md')).toBe(NO_MODULE);
  });
});

describe('buildCoverage', () => {
  it('sem relatório, tudo zerado', () => {
    expect(buildCoverage(null)).toMatchObject({ total: 0, percent: 0, modules: [], partialUnlinked: false });
  });

  it('conta documentos ligados e sem TDN por módulo e ordena do menos coberto', () => {
    const r = report(
      [pair('preco:a.md', 'T1', 'diverges'), pair('preco:b.md', 'T2', 'aligned'), pair('pedido:c.md', 'T3', 'review')],
      ['preco:d.md', 'pedido:e.md', 'pedido:f.md', 'pedido:g.md']
    );
    const c = buildCoverage(r);
    expect(c).toMatchObject({ total: 7, linked: 3, unlinked: 4, percent: 43, diverges: 1, review: 1, aligned: 1 });
    expect(c.modules.map((m) => [m.module, m.percent])).toEqual([
      ['pedido', 25],
      ['preco', 67]
    ]);
  });

  it('documento ligado a várias páginas conta uma vez, com o pior status', () => {
    const c = buildCoverage(report([pair('m:a.md', 'T1', 'aligned'), pair('m:a.md', 'T2', 'diverges')], []));
    expect(c).toMatchObject({ linked: 1, diverges: 1, aligned: 0, percent: 100 });
  });

  it('lista de sem-TDN truncada: total exato, detalhe por módulo parcial', () => {
    const c = buildCoverage(report([pair('m:a.md', 'T', 'aligned')], ['m:b.md'], 10));
    expect(c.unlinked).toBe(10);
    expect(c.total).toBe(11);
    expect(c.partialUnlinked).toBe(true);
  });
});
