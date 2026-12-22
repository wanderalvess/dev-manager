import { describe, expect, it } from 'vitest';
import { DOCS_AREAS, docsAreaOf, sectionForArea, type DocsSection } from './docsAreas';

describe('docsAreas', () => {
  it('toda tela fica em exatamente uma área', () => {
    const all: DocsSection[] = ['library', 'ask', 'links', 'coverage', 'generate', 'tdn', 'divergences', 'sources'];
    const inAreas = DOCS_AREAS.flatMap((a) => a.tabs.map((t) => t.section));
    expect([...inAreas].sort()).toEqual([...all].sort());
  });

  it('acha a área de uma tela', () => {
    expect(docsAreaOf('links').id).toBe('compare');
    expect(docsAreaOf('tdn').id).toBe('write');
  });

  it('volta à última aba usada na área e ignora aba de outra área', () => {
    const compare = docsAreaOf('coverage');
    expect(sectionForArea(compare, {})).toBe('coverage');
    expect(sectionForArea(compare, { compare: 'divergences' })).toBe('divergences');
    expect(sectionForArea(compare, { compare: 'tdn' })).toBe('coverage');
  });
});
