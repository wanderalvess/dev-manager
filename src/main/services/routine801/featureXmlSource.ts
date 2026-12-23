import fs from 'fs';
import path from 'path';
import { mvnFeaturePath, parsePaxRepositories } from '../../../shared/infrFeatureArtifacts';
import { buildFeatureXmlFetchScript, KARAF_HOME, parseFeaturesXml, parseFeatureXmlFetchOutput, parseRepositoryRefs, type XmlFeature } from '../../../shared/infrFeatureXml';
import type { FeatureSource } from '../../../shared/routine801Plan';
import type { AppSettings } from '../../../shared/types';
import { httpRequest } from '../../utils/httpRequest';
import { isDockerKaraf, karafDockerContainer, resolveDockerKarafDistro } from '../../utils/karafDockerUtils';
import { execFileAsync, isInsideDir } from '../../utils/security';
import { readKarafInstallInfo } from '../karaf/karafInstallInfo';

/** Lê os features.xml pedidos (caminho no Maven → conteúdo). O que não vier no Map não pôde ser lido. */
export type XmlReader = (paths: string[]) => Promise<Map<string, string>>;

const PAX_CFG = 'etc/org.ops4j.pax.url.mvn.cfg';
const PARALLEL = 8;
/** O roteiro vai na linha de comando do Windows (32 mil caracteres): lotes pequenos cabem com folga. */
const CONTAINER_BATCH = 40;
const MAX_REPOSITORIES = 150;

/** Karaf no Windows: primeiro o que ele já baixou, depois os repositórios (e o acesso) que ele mesmo usa. Só leitura. */
export function windowsXmlReader(root: string, request: typeof httpRequest = httpRequest): XmlReader | null {
  if (!root || !fs.existsSync(path.join(root, 'etc'))) return null;
  const localDirs = [readKarafInstallInfo(root).mavenLocalRepository, path.join(root, 'data', 'downloads'), path.join(root, 'system')].filter((d): d is string => !!d);
  let repositories: string[] = [];
  try {
    repositories = parsePaxRepositories(fs.readFileSync(path.join(root, ...PAX_CFG.split('/')), 'utf-8'));
  } catch {
    // Sem o arquivo só valem as pastas locais
  }

  const readOne = async (xmlPath: string): Promise<string | undefined> => {
    for (const dir of localDirs) {
      const file = path.join(dir, ...xmlPath.split('/'));
      if (!isInsideDir(file, dir)) return undefined;
      try {
        return await fs.promises.readFile(file, 'utf-8');
      } catch {
        // Não está nesta pasta: tenta a próxima
      }
    }
    for (const base of repositories) {
      try {
        // A URL pode levar usuário e senha do Nexus: nunca entra em mensagem nem em registro
        const res = await request(`${base}/${xmlPath}`, { method: 'GET', headers: {}, timeout: 15_000, verifyTls: base.includes('@') });
        if (res.ok) return await res.text();
      } catch {
        // Repositório fora do ar: tenta o próximo
      }
    }
    return undefined;
  };

  return async (paths) => {
    const found = new Map<string, string>();
    for (let i = 0; i < paths.length; i += PARALLEL) {
      await Promise.all(
        paths.slice(i, i + PARALLEL).map(async (p) => {
          const xml = await readOne(p);
          if (xml !== undefined) found.set(p, xml);
        })
      );
    }
    return found;
  };
}

type ContainerRun = (args: string[], timeoutMs: number) => Promise<string>;

/** Karaf num container: roda de dentro dele, com a mesma rede e o mesmo acesso ao Nexus. Só leitura. */
export function containerXmlReader(run: ContainerRun): XmlReader {
  let repositories: Promise<string[]> | undefined;
  const readRepositories = () => (repositories ??= run(['cat', `${KARAF_HOME}/${PAX_CFG}`], 30_000).then(parsePaxRepositories));
  const fetchFrom = async (dir: string, repos: string[], paths: string[]) => {
    const script = Buffer.from(buildFeatureXmlFetchScript(repos, paths, dir)).toString('base64');
    return parseFeatureXmlFetchOutput(await run(['sh', '-c', `echo ${script}|base64 -d|sh`], 180_000)).files;
  };
  return async (paths) => {
    const found = new Map<string, string>();
    const repos = await readRepositories();
    for (let i = 0; i < paths.length; i += CONTAINER_BATCH) {
      const batch = paths.slice(i, i + CONTAINER_BATCH);
      for (const [p, xml] of await fetchFrom(`${KARAF_HOME}/data/downloads`, repos, batch)) found.set(p, xml);
      // Os repositórios do próprio Karaf vêm na imagem, em system/
      const missing = batch.filter((p) => !found.has(p));
      if (missing.length) for (const [p, xml] of await fetchFrom(`${KARAF_HOME}/system`, [], missing)) found.set(p, xml);
    }
    return found;
  };
}

/** Leitor do Karaf das Configurações; null quando não há como ler (Karaf no WSL sem container, pasta não configurada). */
export async function createXmlReader(settings: AppSettings): Promise<XmlReader | null> {
  if (isDockerKaraf(settings)) {
    const distro = await resolveDockerKarafDistro(settings);
    const container = karafDockerContainer(settings);
    // --exec: sem o shell da distro no meio, o roteiro chega inteiro ao container
    return containerXmlReader(async (args, timeout) => {
      const { stdout } = await execFileAsync('wsl.exe', ['-d', distro, '--exec', 'docker', 'exec', container, ...args], { timeout, windowsHide: true, maxBuffer: 64 * 1024 * 1024 });
      return String(stdout);
    });
  }
  if (settings.karafEnvironment === 'wsl' || settings.karafEnvironment === 'docker') return null;
  return windowsXmlReader(settings.karafPath?.trim() ?? '');
}

/** Lê cada features.xml uma vez só durante um plano, e segue os `<repository>` que ele puxa. */
export class FeatureXmlStore {
  private readonly files = new Map<string, string>();
  private readonly missed = new Set<string>();

  constructor(private readonly reader: XmlReader | null) {}

  private async load(paths: string[]): Promise<void> {
    const pending = [...new Set(paths)].filter((p) => !this.files.has(p) && !this.missed.has(p));
    if (pending.length === 0) return;
    const found = this.reader ? await this.reader(pending).catch(() => new Map<string, string>()) : new Map<string, string>();
    for (const p of pending) {
      const xml = found.get(p);
      if (xml === undefined) this.missed.add(p);
      else this.files.set(p, xml);
    }
  }

  /** Features dos repositórios informados e dos que eles puxam; `complete` só quando todos foram lidos. */
  async features(mvnUrls: string[]): Promise<{ features: XmlFeature[]; complete: boolean }> {
    const visited = new Set<string>();
    let complete = true;
    let level = mvnUrls;
    const features: XmlFeature[] = [];
    while (level.length > 0) {
      const paths: string[] = [];
      for (const mvn of level) {
        const p = mvnFeaturePath(mvn);
        if (!p) complete = false;
        else if (!visited.has(p)) {
          visited.add(p);
          paths.push(p);
        }
      }
      if (visited.size > MAX_REPOSITORIES) return { features, complete: false };
      await this.load(paths);
      level = [];
      for (const p of paths) {
        const xml = this.files.get(p);
        if (xml === undefined) complete = false;
        else {
          features.push(...parseFeaturesXml(xml));
          level.push(...parseRepositoryRefs(xml));
        }
      }
    }
    return { features, complete };
  }

  async source(nome: string, versao: string, mvn: string | undefined): Promise<FeatureSource | undefined> {
    if (!mvn) return undefined;
    const { features, complete } = await this.features([mvn]);
    const feature = features.find((f) => f.name === nome && f.version === versao);
    return feature && { feature, siblings: features, complete };
  }
}
