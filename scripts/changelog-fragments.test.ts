import { describe, expect, it } from 'vitest';
import { buildRelease, countItems, mergeSections, parseSections, type ChangelogSource } from './changelog-fragments';

const HISTORY = '## [1.0.0] - 2026-01-01\n### Adicionado\n- Antigo\n\n### Testes\n- Fora do padrão atual\n';
const makeChangelog = (unreleased = '') => `# Changelog\n\n${unreleased}${HISTORY}`;
const makeFragment = (name: string, content: string): ChangelogSource => ({ name, content });
const release = (changelog: string, fragments: ChangelogSource[], version = '1.1.0') =>
  buildRelease({ changelog, fragments, version, date: '2026-12-22' });

function expectOk(result: ReturnType<typeof release>) {
  if (!result.ok) throw new Error(result.errors.join('\n'));
  return result;
}

describe('parseSections', () => {
  it('lê mais de uma subseção e preserva itens com várias linhas', () => {
    const { sections, errors } = parseSections(
      makeFragment('a.md', '### Corrigido\n- **A**: um\n  continua\n  - sublista\n\n- dois\n\n### Adicionado\n- três\n')
    );
    expect(errors).toEqual([]);
    expect(sections.Corrigido).toEqual(['- **A**: um', '  continua', '  - sublista', '', '- dois']);
    expect(countItems(sections)).toBe(3);
  });

  it('aceita BOM e quebras do Windows', () => {
    expect(parseSections(makeFragment('a.md', '\uFEFF### Segurança\r\n- item\r\n'))).toEqual({
      sections: { Segurança: ['- item'] },
      errors: []
    });
  });

  it('não confunde bloco de código com título', () => {
    const { errors, sections } = parseSections(makeFragment('a.md', '### Alterado\n- veja:\n  ```sh\n# comentário\n  ```\n- outro'));
    expect(errors).toEqual([]);
    expect(countItems(sections)).toBe(2);
  });

  it.each([
    ['vazio', '\n', 'arquivo vazio'],
    ['subseção desconhecida', '### Testes\n- x', 'a.md:1: título "### Testes"'],
    ['título de versão', '## [1.2.0]\n### Corrigido\n- x', 'a.md:1: título "## [1.2.0]"'],
    ['texto solto', 'Oi\n### Corrigido\n- x', 'a.md:1: texto fora de subseção'],
    ['subseção sem item', '### Corrigido\n\n### Alterado\n- x', 'a.md:1: "### Corrigido" precisa'],
    ['subseção que começa com texto', '### Corrigido\ntexto\n- x', 'a.md:1: "### Corrigido" precisa']
  ])('recusa arquivo %s', (_caso, content, message) => {
    expect(parseSections(makeFragment('a.md', content)).errors.join('\n')).toContain(message);
  });
});

describe('mergeSections', () => {
  it('usa a ordem fixa das subseções e a ordem recebida dos itens', () => {
    const merged = mergeSections([{ Corrigido: ['- c1'] }, { Removido: ['- r'], Adicionado: ['- a'], Corrigido: ['- c2'] }]);
    expect(Object.keys(merged)).toEqual(['Adicionado', 'Corrigido', 'Removido']);
    expect(merged.Corrigido).toEqual(['- c1', '- c2']);
  });
});

describe('buildRelease', () => {
  it('reúne [Não lançado] primeiro e depois os arquivos em ordem alfabética', () => {
    const result = expectOk(
      release(makeChangelog('## [Não lançado]\n### Corrigido\n- pendente\n\n'), [
        makeFragment('b.md', '### Corrigido\n- b'),
        makeFragment('a.md', '### Corrigido\n- a\n### Adicionado\n- novo')
      ])
    );
    expect(result.items).toBe(4);
    expect(result.changelog).toBe(
      `# Changelog\n\n## [1.1.0] - 2026-12-22\n### Adicionado\n- novo\n\n### Corrigido\n- pendente\n- a\n- b\n\n${HISTORY}`
    );
  });

  it('funciona sem a seção [Não lançado] ou com ela vazia', () => {
    const fragments = [makeFragment('a.md', '### Alterado\n- a')];
    const without = expectOk(release(makeChangelog(), fragments));
    expect(expectOk(release(makeChangelog('## [Não lançado]\n\n'), fragments)).changelog).toBe(without.changelog);
  });

  it('mantém CRLF e não toca nas versões antigas', () => {
    const changelog = makeChangelog('## [Não lançado]\n### Corrigido\n- p\n\n').replace(/\n/g, '\r\n');
    const result = expectOk(release(changelog, [makeFragment('a.md', '### Corrigido\n- a\n')]));
    expect(result.changelog.endsWith(HISTORY.replace(/\n/g, '\r\n'))).toBe(true);
    expect(result.changelog.replace(/\r\n/g, '')).not.toContain('\n');
  });

  it.each([
    ['versão repetida', makeChangelog(), '1.0.0', 'já tem a versão 1.0.0'],
    ['versão inválida', makeChangelog(), 'x', 'Versão inválida'],
    ['nada para lançar', makeChangelog('## [Não lançado]\n\n'), '1.1.0', 'nenhuma novidade'],
    ['[Não lançado] fora do formato', makeChangelog('## [Não lançado]\n### Outro\n- x\n\n'), '1.1.0', '[Não lançado]:1: título'],
    ['[Não lançado] fora do topo', `${makeChangelog()}\n## [Não lançado]\n`, '1.1.0', 'primeira seção']
  ])('recusa %s', (_caso, changelog, version, message) => {
    const result = release(changelog, [], version);
    expect(result.ok ? '' : result.errors.join('\n')).toContain(message);
  });
});
