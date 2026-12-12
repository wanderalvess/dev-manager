import { describe, expect, it } from 'vitest';
import { applyRelatedMap, parseRelatedMap, setRelatedLinks } from './knowledgeBaseRelated';
import type { KbIngestItem } from './knowledgeBaseTypes';

const YAML = [
  '# comentário',
  '- code: "mod:mapeamento-api-a.md"   # GET /a',
  '  tdn:',
  '    - "docs/Documentações TDN/TDN A.txt"   # alta 0.70 | A',
  '    - "docs/Documentações TDN/TDN B.txt"   # baixa 0.20 | B',
  '- code: "mod:mapeamento-api-b.md"',
  '  tdn: []   # sem candidato',
  ''
].join('\r\n');

const item = (over: Partial<KbIngestItem>): KbIngestItem => ({
  docType: 'api_doc',
  externalId: 'mod:mapeamento-api-a.md',
  title: 't',
  content: 'c',
  ...over
});

describe('parseRelatedMap', () => {
  it('lê os ids do TDN, ignora comentários e itens sem páginas', () => {
    const map = parseRelatedMap(YAML);
    expect([...map.keys()]).toEqual(['mod:mapeamento-api-a.md']);
    expect(map.get('mod:mapeamento-api-a.md')).toEqual([
      'docs/Documentações TDN/TDN A.txt',
      'docs/Documentações TDN/TDN B.txt'
    ]);
  });
});

describe('applyRelatedMap', () => {
  const map = parseRelatedMap(YAML);

  it('liga só páginas que existem e junta com o related do frontmatter', () => {
    const items = [
      item({ related: ['prompt:x'] }),
      item({ docType: 'tdn_page', externalId: 'docs/Documentações TDN/TDN A.txt' })
    ];
    const r = applyRelatedMap(items, map);
    expect(r.linked).toBe(1);
    expect(items[0].related).toEqual(['prompt:x', 'tdn_page:docs/Documentações TDN/TDN A.txt']);
    expect(r.missing).toEqual(['mod:mapeamento-api-a.md → docs/Documentações TDN/TDN B.txt']);
  });

  it('não altera docs que não são de código nem os que não estão no mapa', () => {
    const items = [
      item({ docType: 'prompt', externalId: 'mod:mapeamento-api-a.md' }),
      item({ externalId: 'outro:mapeamento-api-z.md' })
    ];
    expect(applyRelatedMap(items, map).linked).toBe(0);
    expect(items[0].related).toBeUndefined();
  });
});

describe('setRelatedLinks', () => {
  const base = ['# mapa', '- code: "mod:a.md"   # GET /a', '  tdn:', '    - "docs/A.txt"   # alta', '', '- code: "mod:b.md"', '  tdn: []   # sem candidato', ''].join('\n');

  it('troca as páginas de um código existente, mantendo comentário da linha do código e os outros blocos', () => {
    const out = setRelatedLinks(base, 'mod:a.md', ['docs/B.txt', 'docs/C.txt']);
    expect(out).toContain('- code: "mod:a.md"   # GET /a');
    expect(parseRelatedMap(out).get('mod:a.md')).toEqual(['docs/B.txt', 'docs/C.txt']);
    expect(out).toContain('- code: "mod:b.md"');
    expect(out).toContain('# mapa');
  });

  it('preenche um código que estava com `tdn: []`', () => {
    const out = setRelatedLinks(base, 'mod:b.md', ['docs/X.txt']);
    expect(parseRelatedMap(out).get('mod:b.md')).toEqual(['docs/X.txt']);
    expect(parseRelatedMap(out).get('mod:a.md')).toEqual(['docs/A.txt']);
  });

  it('lista vazia desfaz o vínculo (vira `tdn: []` e some do mapa lido)', () => {
    const out = setRelatedLinks(base, 'mod:a.md', []);
    expect(out).toContain('  tdn: []');
    expect(parseRelatedMap(out).has('mod:a.md')).toBe(false);
  });

  it('acrescenta código novo no fim e escapa aspas', () => {
    const out = setRelatedLinks(base, 'mod:c.md', ['docs/"Q".txt']);
    expect(parseRelatedMap(out).get('mod:c.md')).toEqual(['docs/"Q".txt']);
    expect(out.endsWith('\n')).toBe(true);
  });

  it('cria o arquivo do zero e preserva CRLF', () => {
    expect(parseRelatedMap(setRelatedLinks('', 'mod:a.md', ['p.txt'])).get('mod:a.md')).toEqual(['p.txt']);
    expect(setRelatedLinks('- code: "x"\r\n  tdn: []\r\n', 'x', ['p']).includes('\r\n')).toBe(true);
  });

  it('não duplica ids e rejeita id com quebra de linha', () => {
    expect(parseRelatedMap(setRelatedLinks('', 'a', ['p', 'p'])).get('a')).toEqual(['p']);
    expect(() => setRelatedLinks('', 'a', ['p\n- code: "evil"'])).toThrow();
  });
});
