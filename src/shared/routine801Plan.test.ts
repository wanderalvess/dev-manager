import { describe, expect, it } from 'vitest';
import { buildRoutine801Plan, type FeatureSource, type InstalledFeature } from './routine801Plan';
import type { XmlFeature } from './infrFeatureXml';
import type { Routine801Feature } from './types';

const f = (nome: string, versao: string, status = 'LIBERADO'): Routine801Feature => ({
  nome, versao, codigoRotina: 0, codigoModulo: 0, tipoProjeto: 'SERVICO', descricao: nome, status
});
const x = (name: string, version: string, deps: Record<string, string> = {}): XmlFeature => ({
  name, version, dependencies: Object.entries(deps).map(([n, range]) => ({ name: n, ...(range ? { range } : {}) }))
});
const inst = (...list: string[]): InstalledFeature[] => list.map((s) => ({ nome: s.split('@')[0], versao: s.split('@')[1] }));

function run(o: { requested: Routine801Feature[]; catalog?: Routine801Feature[]; installed?: InstalledFeature[] | null; xml?: XmlFeature[]; complete?: boolean; installedXml?: XmlFeature[] | null }) {
  const xml = o.xml ?? [];
  const source = async (nome: string, versao: string): Promise<FeatureSource | undefined> => {
    const feature = xml.find((e) => e.name === nome && e.version === versao);
    return feature && { feature, siblings: xml.filter((e) => e.name.startsWith('irmao')), complete: o.complete ?? true };
  };
  return buildRoutine801Plan({
    requested: o.requested, catalog: o.catalog ?? o.requested, installed: o.installed === undefined ? [] : o.installed, source,
    installedXml: o.installedXml === undefined ? [] : o.installedXml
  });
}
const names = (p: Awaited<ReturnType<typeof run>>) => p.items.map((i) => `${i.feature.nome}@${i.feature.versao}`);

describe('buildRoutine801Plan', () => {
  it('leva junto a dependência que falta, antes de quem a exige e recursivamente', async () => {
    const p = await run({
      requested: [f('winthor-a', '1')],
      catalog: [f('winthor-a', '1'), f('winthor-b', '1.5'), f('winthor-b', '2.0'), f('winthor-c', '1')],
      xml: [x('winthor-a', '1', { 'winthor-b': '[1,2)' }), x('winthor-b', '1.5', { 'winthor-c': '' }), x('winthor-c', '1')]
    });
    expect(names(p)).toEqual(['winthor-c@1', 'winthor-b@1.5', 'winthor-a@1']);
    expect(p.items[1].requiredBy).toBe('winthor-a');
    expect(p.conflicts).toEqual([]);
    expect(p.unverified).toEqual([]);
  });

  it('não mexe na dependência que a instalada já atende', async () => {
    const p = await run({ requested: [f('winthor-a', '1')], installed: inst('winthor-b@1.39.0.1'), xml: [x('winthor-a', '1', { 'winthor-b': '[1.8,2)' })] });
    expect(names(p)).toEqual(['winthor-a@1']);
    expect(p.checks[0]).toMatchObject({ situation: 'ok', versao: '1.39.0.1' });
  });

  it('bloqueia quando nenhuma versão serve ou só serviria rebaixando', async () => {
    const xml = [x('winthor-a', '1', { 'winthor-b': '[1,2)' })];
    const none = await run({ requested: [f('winthor-a', '1')], xml });
    expect(none.conflicts[0]).toContain('winthor-b');
    const down = await run({ requested: [f('winthor-a', '1')], catalog: [f('winthor-a', '1'), f('winthor-b', '1.5')], installed: inst('winthor-b@2.1'), xml });
    expect(down.conflicts[0]).toContain('menor que a instalada (2.1)');
  });

  it('não troca uma liberada instalada por homologação', async () => {
    const p = await run({
      requested: [f('winthor-a', '1')],
      catalog: [f('winthor-a', '1'), f('winthor-b', '1'), f('winthor-b', '2', 'HOMOLOGACAO')],
      installed: inst('winthor-b@1'),
      xml: [x('winthor-a', '1', { 'winthor-b': '[2,3)' })]
    });
    expect(p.conflicts[0]).toContain('homologação');
  });

  it('aponta dois itens do lote que se contradizem', async () => {
    const p = await run({ requested: [f('winthor-a', '1'), f('winthor-b', '3')], xml: [x('winthor-a', '1', { 'winthor-b': '[1,2)' }), x('winthor-b', '3')] });
    expect(p.conflicts).toHaveLength(1);
    expect(p.conflicts[0]).toContain('o plano leva a 3');
  });

  it('aponta o instalado que a versão nova deixaria de atender', async () => {
    const p = await run({
      requested: [f('winthor-b', '2.0')], installed: inst('winthor-b@1.9', 'winthor-z@1'), xml: [x('winthor-b', '2.0')],
      installedXml: [x('winthor-z', '1', { 'winthor-b': '[1.8,2)' }), x('winthor-z', '0.9', { 'winthor-b': '[1,1.5)' })]
    });
    expect(p.conflicts).toEqual(['winthor-z 1, já instalado, exige winthor-b [1.8,2) e deixaria de ser atendido pela 2.0.']);
  });

  it('diz "não conferida" sem XML, sem instalados ou com repositório faltando', async () => {
    expect((await run({ requested: [f('winthor-a', '1')] })).unverified[0]).toContain('features.xml');
    const xml = [x('winthor-a', '1', { 'winthor-b': '' })];
    const noList = await run({ requested: [f('winthor-a', '1')], installed: null, xml });
    expect(noList.unverified[0]).toContain('instalado no Karaf');
    expect(noList.checks[0].situation).toBe('unknown');
    const partial = await run({ requested: [f('winthor-a', '1')], xml, complete: false });
    expect(partial.conflicts).toEqual([]);
    expect(partial.unverified).toHaveLength(1);
    const noDependents = await run({ requested: [f('winthor-a', '2')], installed: inst('winthor-a@1'), xml: [x('winthor-a', '2')], installedXml: null });
    expect(noDependents.unverified[0]).toContain('dependem');
  });

  it('dependência circular termina, e a do mesmo repositório não vira item', async () => {
    const p = await run({
      requested: [f('winthor-a', '1')], catalog: [f('winthor-a', '1'), f('winthor-b', '1')],
      xml: [x('winthor-a', '1', { 'winthor-b': '', irmao: '' }), x('winthor-b', '1', { 'winthor-a': '' }), x('irmao', '4')]
    });
    expect(names(p)).toEqual(['winthor-b@1', 'winthor-a@1']);
    expect(p.checks.find((c) => c.nome === 'irmao')?.situation).toBe('bundled');
  });
});
