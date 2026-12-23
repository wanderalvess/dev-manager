import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppSettings, KarafBundleInfo, Routine801CatalogResponse, Routine801Feature } from '../../../shared/types';
import { containerXmlReader, FeatureXmlStore, windowsXmlReader } from './featureXmlSource';
import { brokenBundles, Routine801PlanService } from './Routine801PlanService';

const mvn = (nome: string, versao: string) => `mvn:br.com.pcsist.winthor.servico/${nome}-features/${versao}/xml/features`;
const xmlPath = (nome: string, versao: string) => `br/com/pcsist/winthor/servico/${nome}-features/${versao}/${nome}-features-${versao}-features.xml`;
const feat = (nome: string, versao: string, extra: Partial<Routine801Feature> = {}): Routine801Feature => ({
  nome, versao, codigoRotina: 0, codigoModulo: 0, tipoProjeto: 'SERVICO', descricao: nome, status: 'LIBERADO', featureMavenUrl: mvn(nome, versao), ...extra
});
const xml = (nome: string, versao: string, deps = '', refs = '') => `<features>${refs}<feature name="${nome}" version="${versao}">${deps}</feature></features>`;
const cat = (...funcionalidades: Routine801Feature[]): Routine801CatalogResponse => ({ repositorios: [], funcionalidades });
const bundle = (symbolicName: string, version: string, state: string) => ({ id: '1', name: symbolicName, symbolicName, version, state }) as KarafBundleInfo;

function setup(o: { online?: boolean; installed?: [string, string][]; updates?: Routine801CatalogResponse; installs?: Routine801CatalogResponse; files?: Record<string, string>; bundles?: KarafBundleInfo[] }) {
  const karaf = {
    isKarafRunning: vi.fn(async () => o.online ?? true),
    listInstalledFeatures: vi.fn(async () => (o.installed ?? []).map(([name, version]) => ({ name, version, state: 'Started', repository: '' }))),
    listFeatureRepositories: vi.fn(async () => (o.installed ?? []).map(([name, version]) => ({ name, url: mvn(name, version) }))),
    listBundlesOrThrow: vi.fn(async () => o.bundles ?? [])
  };
  const catalog = {
    getServerUrl: (u?: string) => u || 'http://localhost',
    fetchUpdates: vi.fn(async () => o.updates ?? cat()),
    fetchInstallations: vi.fn(async () => o.installs ?? cat())
  };
  const files = new Map(Object.entries(o.files ?? {}));
  const reader = async () => async (paths: string[]) => new Map([...files].filter(([p]) => paths.includes(p)));
  return { karaf, catalog, service: new Routine801PlanService(() => ({}) as AppSettings, karaf, catalog, reader, 0) };
}

describe('Routine801PlanService', () => {
  it('monta o plano com o XML da versão nova e aponta o instalado que deixaria de atender', async () => {
    const { service } = setup({
      installed: [['winthor-b', '1.9'], ['winthor-z', '1']],
      updates: cat(feat('winthor-b', '2.0', { versaoAnterior: '1.9' })),
      files: {
        [xmlPath('winthor-b', '2.0')]: xml('winthor-b', '2.0'),
        [xmlPath('winthor-b', '1.9')]: xml('winthor-b', '1.9'),
        [xmlPath('winthor-z', '1')]: xml('winthor-z', '1', '<feature version="[1.8,2)">winthor-b</feature>')
      }
    });
    const plan = await service.plan({ items: [{ nome: 'winthor-b', versao: '2.0' }] });
    expect(plan.conflicts).toHaveLength(1);
    expect(plan.conflicts[0]).toContain('winthor-z 1');
    expect(plan.unverified).toEqual([]);
  });

  it('avisa quando falta o XML de um instalado', async () => {
    const { service } = setup({
      installed: [['winthor-b', '1.9'], ['winthor-z', '1']],
      updates: cat(feat('winthor-b', '2.0')),
      files: { [xmlPath('winthor-b', '2.0')]: xml('winthor-b', '2.0'), [xmlPath('winthor-b', '1.9')]: xml('winthor-b', '1.9') }
    });
    const plan = await service.plan({ items: [{ nome: 'winthor-b', versao: '2.0' }] });
    expect(plan.unverified.join()).toContain('winthor-z 1');
  });

  it('não usa o Karaf das Configurações para outro WTA', async () => {
    const { service, karaf } = setup({ installed: [['winthor-b', '1']] });
    const r = await service.installed('http://outro');
    expect(r.installed).toBeNull();
    expect(r.reason).toContain('não é o das Configurações');
    expect(karaf.listInstalledFeatures).not.toHaveBeenCalled();
  });

  it('separa "não deu para ler" de lista vazia', async () => {
    expect((await setup({ online: false }).service.installed()).reason).toContain('console do Karaf');
    expect((await setup({ installed: [] }).service.installed()).installed).toBeNull();
  });

  it('recusa versão que saiu do catálogo', async () => {
    await expect(setup({}).service.plan({ items: [{ nome: 'winthor-x', versao: '1' }] })).rejects.toThrow('não está mais no catálogo');
  });

  it('só confirma quando a versão mudou, e separa o que já estava quebrado', async () => {
    const items = [{ nome: 'winthor-b', versao: '2.0' }];
    const bundles = [bundle('a', '1', 'Installed'), bundle('b', '1', 'Failure'), bundle('c', '1', 'Active')];
    const ok = await setup({ installed: [['winthor-b', '2.0']], bundles }).service.verify({ items, brokenBefore: ['a 1: Installed'] });
    expect(ok.checks[0].state).toBe('confirmed');
    expect(ok.newBroken).toEqual(['b 1: Failure']);
    expect((await setup({ installed: [['winthor-b', '1.9']] }).service.verify({ items })).checks[0]).toMatchObject({ state: 'unchanged', encontrada: '1.9' });
    const blind = await setup({ online: false }).service.verify({ items });
    expect(blind).toMatchObject({ checks: [{ state: 'unknown' }], bundlesChecked: false });
  });

  it('aponta duas versões ativas só dos bundles do WinThor', () => {
    const list = ['winthor-core', 'guava'].flatMap((n) => [bundle(n, '1', 'Active'), bundle(n, '2', 'Active')]);
    expect(brokenBundles(list)).toEqual(['winthor-core: 1 e 2 ativas ao mesmo tempo']);
  });
});

describe('leitura do features.xml', () => {
  let root: string;
  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-801-'));
    fs.mkdirSync(path.join(root, 'etc'));
    fs.writeFileSync(path.join(root, 'etc', 'org.ops4j.pax.url.mvn.cfg'), 'org.ops4j.pax.url.mvn.repositories=http://u:segredo@nexus/repo@id=x\n');
  });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it('lê primeiro o que o Karaf já baixou e só pede ao Nexus o que falta', async () => {
    const local = path.join(root, 'data', 'downloads', ...xmlPath('winthor-a', '1').split('/'));
    fs.mkdirSync(path.dirname(local), { recursive: true });
    fs.writeFileSync(local, 'LOCAL');
    const request = vi.fn(async () => ({ ok: true, status: 200, statusText: '', text: async () => 'NEXUS', buffer: async () => Buffer.from('') }));
    const files = await windowsXmlReader(root, request)!([xmlPath('winthor-a', '1'), xmlPath('winthor-b', '2')]);
    expect([...files.values()].sort()).toEqual(['LOCAL', 'NEXUS']);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('não sai da pasta do Karaf por um caminho com ".."', async () => {
    const request = vi.fn();
    const files = await windowsXmlReader(root, request as never)!(['../../../etc/org.ops4j.pax.url.mvn.cfg']);
    expect(files.size).toBe(0);
    expect(request).not.toHaveBeenCalled();
  });

  it('segue os repositórios puxados e diz quando algum não veio', async () => {
    const ref = `<repository>${mvn('winthor-b', '1')}</repository>`;
    const reader = (files: Record<string, string>) => async (paths: string[]) => new Map(Object.entries(files).filter(([p]) => paths.includes(p)));
    const a = { [xmlPath('winthor-a', '1')]: xml('winthor-a', '1', '', ref) };
    const partial = await new FeatureXmlStore(reader(a)).source('winthor-a', '1', mvn('winthor-a', '1'));
    expect(partial?.complete).toBe(false);
    const full = await new FeatureXmlStore(reader({ ...a, [xmlPath('winthor-b', '1')]: xml('winthor-b', '1', '', `<repository>${mvn('winthor-a', '1')}</repository>`) })).source('winthor-a', '1', mvn('winthor-a', '1'));
    expect(full).toMatchObject({ complete: true });
    expect(full?.siblings.map((s) => s.name)).toEqual(['winthor-a', 'winthor-b']);
    expect(await new FeatureXmlStore(null).source('winthor-a', '1', mvn('winthor-a', '1'))).toBeUndefined();
  });

  it('no container, busca em system/ o que não achou nos downloads', async () => {
    const p = xmlPath('winthor-a', '1');
    const scripts: string[] = [];
    const files = await containerXmlReader(async (args) => {
      if (args[0] === 'cat') return 'org.ops4j.pax.url.mvn.repositories=http://nexus/repo@id=x\n';
      const script = Buffer.from(args[2].split(/[ |]/)[1], 'base64').toString();
      scripts.push(script);
      return scripts.length === 1 ? `@@MISS ${p}\n` : `@@FILE ${p}\nXML\n@@END\n`;
    })([p]);
    expect(files.get(p)).toBe('XML');
    expect(scripts[0]).toContain('/data/downloads');
    expect(scripts[1]).toContain('/system');
  });
});
