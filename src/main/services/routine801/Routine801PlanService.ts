import type { AppSettings, KarafBundleInfo, KarafFeatureInfo, KarafFeatureRepoInfo, Routine801CatalogResponse } from '../../../shared/types';
import { catalogRepoFor } from '../../../shared/infrVersionManifest';
import {
  buildRoutine801Plan,
  type InstalledFeature,
  type Routine801InstalledResult,
  type Routine801PlanRequest,
  type Routine801PlanResult,
  type Routine801VerifyRequest,
  type Routine801VerifyResult
} from '../../../shared/routine801Plan';
import { checkInstalled } from '../../../shared/routine801Services';
import { findDuplicateBundles } from '../karaf/karafWiring';
import { createXmlReader, FeatureXmlStore, type XmlReader } from './featureXmlSource';

interface KarafReader {
  isKarafRunning(port?: number): Promise<boolean>;
  listInstalledFeatures(): Promise<KarafFeatureInfo[]>;
  listFeatureRepositories(): Promise<KarafFeatureRepoInfo[]>;
  listBundlesOrThrow(): Promise<KarafBundleInfo[]>;
}

interface CatalogReader {
  getServerUrl(customUrl?: string): string;
  fetchInstallations(customUrl?: string): Promise<Routine801CatalogResponse>;
  fetchUpdates(customUrl?: string): Promise<Routine801CatalogResponse>;
}

const BROKEN_STATES = new Set(['Installed', 'Failure', 'GracePeriod', 'Waiting']);
const CATALOG_TTL_MS = 60_000;
const OWN_REPOSITORY = /^mvn:(br\.com\.pcsist|com\.totvs)/;
const MAX_LISTED = 5;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Bundles que não resolveram ou falharam, e os do WinThor com mais de uma versão ativa. */
export function brokenBundles(bundles: KarafBundleInfo[]): string[] {
  const label = (b: KarafBundleInfo) => `${b.symbolicName || b.name} ${b.version}`;
  const broken = bundles.filter((b) => BROKEN_STATES.has(b.state)).map((b) => `${label(b)}: ${b.state}`);
  const duplicated = findDuplicateBundles(bundles)
    .filter((d) => d.hasMultipleActive && /winthor|pcsist/i.test(d.symbolicName))
    .map((d) => `${d.symbolicName}: ${d.instances.filter((i) => i.state === 'Active').map((i) => i.version).join(' e ')} ativas ao mesmo tempo`);
  return [...broken, ...duplicated];
}

/** Plano de dependências da 801 e conferência depois de instalar. Só leitura: quem instala é o Routine801Service. */
export class Routine801PlanService {
  private readonly catalogs = new Map<string, { at: number; data: Promise<[Routine801CatalogResponse, Routine801CatalogResponse]> }>();

  constructor(
    private readonly settings: () => AppSettings,
    private readonly karaf: KarafReader,
    private readonly catalog: CatalogReader,
    private readonly reader: (settings: AppSettings) => Promise<XmlReader | null> = createXmlReader,
    private readonly settleMs = 5_000
  ) {}

  /** O Karaf das Configurações é o deste WTA? Com outro endereço, a lista dele não diz nada. */
  private ownsKaraf(serverUrl?: string): boolean {
    return !serverUrl?.trim() || this.catalog.getServerUrl(serverUrl) === this.catalog.getServerUrl();
  }

  async installed(serverUrl?: string): Promise<Routine801InstalledResult> {
    if (!this.ownsKaraf(serverUrl)) return { installed: null, reason: 'Este WTA não é o das Configurações, então o console do Karaf configurado não vale para ele.' };
    try {
      if (!(await this.karaf.isKarafRunning())) return { installed: null, reason: 'O console do Karaf não está respondendo. Inicie o Karaf ou confira a porta SSH em Configurações › Karaf.' };
      const list = await this.karaf.listInstalledFeatures();
      // Um Karaf no ar sempre tem features: lista vazia é leitura que falhou
      if (list.length === 0) return { installed: null, reason: 'O Karaf não devolveu a lista de instalados. Confira o usuário e a senha em Configurações › Karaf.' };
      return { installed: list.map((f) => ({ nome: f.name, versao: f.version })) };
    } catch {
      return { installed: null, reason: 'Não deu para ler o console do Karaf. Confira os dados em Configurações › Karaf.' };
    }
  }

  private readCatalogs(serverUrl?: string): Promise<[Routine801CatalogResponse, Routine801CatalogResponse]> {
    const key = this.catalog.getServerUrl(serverUrl);
    const hit = this.catalogs.get(key);
    if (hit && Date.now() - hit.at < CATALOG_TTL_MS) return hit.data;
    const data = Promise.all([this.catalog.fetchUpdates(serverUrl), this.catalog.fetchInstallations(serverUrl)]);
    this.catalogs.set(key, { at: Date.now(), data });
    data.catch(() => this.catalogs.delete(key));
    return data;
  }

  private async readBroken(serverUrl?: string): Promise<string[] | null> {
    if (!this.ownsKaraf(serverUrl)) return null;
    try {
      const bundles = await this.karaf.listBundlesOrThrow();
      return bundles.length > 0 ? brokenBundles(bundles) : null;
    } catch {
      return null;
    }
  }

  async plan({ items, serverUrl }: Routine801PlanRequest): Promise<Routine801PlanResult> {
    const [updates, installs] = await this.readCatalogs(serverUrl);
    const merged: Routine801CatalogResponse = {
      repositorios: [...updates.repositorios, ...installs.repositorios],
      funcionalidades: [...updates.funcionalidades, ...installs.funcionalidades]
    };
    const requested = (items ?? []).map(({ nome, versao }) => {
      const feature = merged.funcionalidades.find((f) => f.nome === nome && f.versao === versao);
      if (!feature) throw new Error(`${nome} ${versao} não está mais no catálogo da 801. Atualize a lista e escolha de novo.`);
      return feature;
    });

    const { installed } = await this.installed(serverUrl);
    const store = new FeatureXmlStore(this.ownsKaraf(serverUrl) ? await this.reader(this.settings()) : null);
    const dependents = installed ? await this.readInstalledXml(store, installed) : { xml: null, unread: [] };
    const plan = await buildRoutine801Plan({
      requested,
      catalog: merged.funcionalidades,
      installed,
      source: (nome, versao) => store.source(nome, versao, catalogRepoFor(nome, versao, merged)),
      installedXml: dependents.xml
    });
    if (dependents.unread.length > 0 && plan.items.some((i) => i.instalada)) {
      const more = dependents.unread.length > MAX_LISTED ? ` e mais ${dependents.unread.length - MAX_LISTED}` : '';
      plan.unverified.push(`Sem o features.xml de ${dependents.unread.slice(0, MAX_LISTED).join(', ')}${more}, não dá para saber se dependem das versões novas.`);
    }
    return { ...plan, brokenBundles: (await this.readBroken(serverUrl)) ?? [] };
  }

  /** As exigências de quem já está instalado, pelos repositórios que o Karaf tem registrados. */
  private async readInstalledXml(store: FeatureXmlStore, installed: InstalledFeature[]) {
    const repos = await this.karaf.listFeatureRepositories().catch(() => []);
    const urls = repos.map((r) => r.url).filter((u) => OWN_REPOSITORY.test(u));
    if (urls.length === 0) return { xml: null, unread: [] };
    const { features } = await store.features(urls);
    if (features.length === 0) return { xml: null, unread: [] };
    const known = new Set(features.map((f) => `${f.name}@${f.version}`));
    const unread = installed.filter((f) => /^winthor-/.test(f.nome) && !known.has(`${f.nome}@${f.versao}`)).map((f) => `${f.nome} ${f.versao}`);
    return { xml: features, unread };
  }

  /** Relê o WTA e o Karaf depois de instalar: a resposta 200 do WTA não prova que a versão mudou. */
  async verify({ items, serverUrl, brokenBefore = [] }: Routine801VerifyRequest): Promise<Routine801VerifyResult> {
    this.catalogs.delete(this.catalog.getServerUrl(serverUrl));
    const before = new Set(brokenBefore);
    let result: Routine801VerifyResult = { checks: [], newBroken: [], bundlesChecked: false };
    // O Karaf troca os bundles depois de responder: espera assentar antes de acusar
    for (let attempt = 0; attempt < 4; attempt++) {
      if (attempt > 0) await wait(this.settleMs);
      const { installed } = await this.installed(serverUrl);
      const catalogs = installed ? null : await this.readCatalogs(serverUrl).catch(() => null);
      const broken = await this.readBroken(serverUrl);
      result = {
        checks: checkInstalled(items ?? [], installed, catalogs?.[0] ?? null, catalogs?.[1] ?? null),
        newBroken: (broken ?? []).filter((b) => !before.has(b)),
        bundlesChecked: broken !== null
      };
      const settled = result.checks.every((c) => c.state !== 'unchanged') && result.newBroken.length === 0;
      if (settled) break;
      this.catalogs.delete(this.catalog.getServerUrl(serverUrl));
    }
    return result;
  }
}
