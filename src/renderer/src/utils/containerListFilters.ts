/**
 * Filtros, ordenação e contagens da lista da tela Containers (plano-tela-containers, fase A).
 * Lógica pura: a página só guarda os critérios e mostra o resultado.
 */
import type { DockerContainerInfo } from '../../../shared/types';
import { INFR_ROLES, type InfrRole } from '../../../shared/infrEnvCheck';
import { containerCardKinds } from './containerCardKind';
import { filterContainers } from './dockerContainerUtils';

export type ContainerStatusFilter = 'all' | 'running' | 'stopped' | 'problem';
export type ContainerKindFilter = 'all' | 'oracle' | 'wta' | 'wsh' | 'other';
export type ContainerSortKey = 'env' | 'name' | 'state' | 'cpu' | 'memory' | 'recent';

/** Valor do seletor de ambiente para containers fora do padrão `<papel>-<ambiente>`. */
export const OTHER_ENV = '__outros__';

export interface ContainerListCriteria {
  text: string;
  status: ContainerStatusFilter;
  kind: ContainerKindFilter;
  /** '' = todos; OTHER_ENV = fora do padrão; senão o nome do ambiente. */
  env: string;
}

export const EMPTY_CRITERIA: ContainerListCriteria = { text: '', status: 'all', kind: 'all', env: '' };

export const cleanContainerName = (c: DockerContainerInfo): string => c.names.replace(/^\//, '');

/** `oracle-develop`, `wta-develop`, `wsh-develop` → `develop`. Fora do padrão → null. */
export function containerEnvName(name: string): string | null {
  const lower = name.replace(/^\//, '').toLowerCase();
  for (const role of INFR_ROLES) {
    const prefix = `${role}-`;
    if (lower.startsWith(prefix) && lower.length > prefix.length) return lower.slice(prefix.length);
  }
  return null;
}

/** Papel pelo prefixo INFR; sem prefixo, cai nos marcadores do cartão (oracle/wta/wsh no nome). */
export function containerRole(name: string): InfrRole | null {
  const lower = name.replace(/^\//, '').toLowerCase();
  const byPrefix = INFR_ROLES.find((r) => lower.startsWith(`${r}-`));
  if (byPrefix) return byPrefix;
  const k = containerCardKinds(lower);
  if (k.isOracle) return 'oracle';
  if (k.isWsh) return 'wsh';
  if (k.isWta) return 'wta';
  return null;
}

/** Código de saída do `Exited (N) ...`; null se o status não trouxer. */
export function exitCode(status: string): number | null {
  const m = /exited \((-?\d+)\)/i.exec(status);
  return m ? Number(m[1]) : null;
}

/** Reiniciando, morto, ou parado com código de saída diferente de zero. */
export function isProblemContainer(c: DockerContainerInfo): boolean {
  if (c.state === 'restarting' || c.state === 'dead') return true;
  if (c.state === 'exited') {
    const code = exitCode(c.status);
    return code !== null && code !== 0;
  }
  return false;
}

function matchesStatus(c: DockerContainerInfo, status: ContainerStatusFilter): boolean {
  if (status === 'running') return c.state === 'running';
  if (status === 'stopped') return c.state !== 'running';
  if (status === 'problem') return isProblemContainer(c);
  return true;
}

function matchesKind(c: DockerContainerInfo, kind: ContainerKindFilter): boolean {
  if (kind === 'all') return true;
  const role = containerRole(cleanContainerName(c));
  return kind === 'other' ? role === null : role === kind;
}

function matchesEnv(c: DockerContainerInfo, env: string): boolean {
  if (!env) return true;
  const e = containerEnvName(cleanContainerName(c));
  return env === OTHER_ENV ? e === null : e === env;
}

export function filterContainerList(containers: DockerContainerInfo[], criteria: ContainerListCriteria): DockerContainerInfo[] {
  return filterContainers(containers, criteria.text.trim()).filter(
    (c) => matchesStatus(c, criteria.status) && matchesKind(c, criteria.kind) && matchesEnv(c, criteria.env)
  );
}

export function isCriteriaActive(criteria: ContainerListCriteria): boolean {
  return (
    criteria.text.trim() !== '' || criteria.status !== 'all' || criteria.kind !== 'all' || criteria.env !== ''
  );
}

const STATUS_LABEL: Record<ContainerStatusFilter, string> = {
  all: 'Todos',
  running: 'Rodando',
  stopped: 'Parados',
  problem: 'Com problema'
};
const KIND_LABEL: Record<ContainerKindFilter, string> = {
  all: 'Todos',
  oracle: 'Oracle',
  wta: 'WTA',
  wsh: 'WSH',
  other: 'Outros'
};

/** Resumo legível dos filtros ativos, para o estado vazio. */
export function describeCriteria(criteria: ContainerListCriteria): string {
  const parts: string[] = [];
  if (criteria.text.trim()) parts.push(`texto "${criteria.text.trim()}"`);
  if (criteria.status !== 'all') parts.push(`estado ${STATUS_LABEL[criteria.status]}`);
  if (criteria.kind !== 'all') parts.push(`tipo ${KIND_LABEL[criteria.kind]}`);
  if (criteria.env) parts.push(`ambiente ${criteria.env === OTHER_ENV ? 'Outros' : criteria.env}`);
  return parts.join(', ');
}

/** Lista sem nenhum container: o que dizer conforme o runtime escolhido e se o Docker dele responde. */
export function describeNoContainers(distro: string, dockerRunning: boolean): { title: string; description: string } {
  if (!dockerRunning) {
    return {
      title: distro ? `O Docker da distro ${distro} está parado` : 'O Docker do Windows está parado',
      description: distro
        ? 'Inicie o Docker no aviso do topo da tela para ver os containers dela.'
        : 'Abra o Docker Desktop e recarregue, ou escolha uma distro do WSL em Runtime.'
    };
  }
  return {
    title: distro ? `Nenhum container na distro ${distro}` : 'Nenhum container no Docker do Windows',
    description: distro
      ? 'Suba um docker-compose no painel acima ou escolha outro runtime.'
      : 'Suba um docker-compose no painel acima. Se os seus containers ficam no WSL, escolha a distro em Runtime.'
  };
}

export interface ContainerListCounts {
  status: Record<ContainerStatusFilter, number>;
  kind: Record<ContainerKindFilter, number>;
  /** Ambientes encontrados, em ordem alfabética, com contagem. */
  envs: { name: string; count: number }[];
  otherEnvCount: number;
}

export function countContainerList(containers: DockerContainerInfo[]): ContainerListCounts {
  const status: Record<ContainerStatusFilter, number> = { all: 0, running: 0, stopped: 0, problem: 0 };
  const kind: Record<ContainerKindFilter, number> = { all: 0, oracle: 0, wta: 0, wsh: 0, other: 0 };
  const envMap = new Map<string, number>();
  let otherEnvCount = 0;
  for (const c of containers) {
    status.all++;
    kind.all++;
    if (c.state === 'running') status.running++;
    else status.stopped++;
    if (isProblemContainer(c)) status.problem++;
    const name = cleanContainerName(c);
    kind[containerRole(name) ?? 'other']++;
    const env = containerEnvName(name);
    if (env) envMap.set(env, (envMap.get(env) ?? 0) + 1);
    else otherEnvCount++;
  }
  const envs = [...envMap.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([name, count]) => ({ name, count }));
  return { status, kind, envs, otherEnvCount };
}

export interface ContainerUsage {
  cpu: number;
  memory: number;
}

const STATE_ORDER: Record<DockerContainerInfo['state'], number> = {
  restarting: 0,
  dead: 1,
  running: 2,
  paused: 3,
  created: 4,
  exited: 5,
  unknown: 6
};
const ROLE_ORDER: Record<InfrRole, number> = { oracle: 0, wta: 1, wsh: 2 };

/** Ordena sem alterar a entrada. `usage` dá CPU/memória (%) por id; sem métrica conta como 0. */
export function sortContainers(
  containers: DockerContainerInfo[],
  key: ContainerSortKey,
  usage: (c: DockerContainerInfo) => ContainerUsage | undefined = () => undefined
): DockerContainerInfo[] {
  const byName = (a: DockerContainerInfo, b: DockerContainerInfo) =>
    cleanContainerName(a).localeCompare(cleanContainerName(b));
  const cmp = (a: DockerContainerInfo, b: DockerContainerInfo): number => {
    switch (key) {
      case 'name':
        return byName(a, b);
      case 'state':
        return STATE_ORDER[a.state] - STATE_ORDER[b.state] || byName(a, b);
      case 'cpu':
        return (usage(b)?.cpu ?? 0) - (usage(a)?.cpu ?? 0) || byName(a, b);
      case 'memory':
        return (usage(b)?.memory ?? 0) - (usage(a)?.memory ?? 0) || byName(a, b);
      case 'recent':
        return b.created.localeCompare(a.created) || byName(a, b);
      case 'env':
      default: {
        const ea = containerEnvName(cleanContainerName(a));
        const eb = containerEnvName(cleanContainerName(b));
        // Containers fora do padrão vão para o fim.
        if (ea === null && eb !== null) return 1;
        if (eb === null && ea !== null) return -1;
        const byEnv = (ea ?? '').localeCompare(eb ?? '');
        if (byEnv) return byEnv;
        const ra = containerRole(cleanContainerName(a));
        const rb = containerRole(cleanContainerName(b));
        return (ra ? ROLE_ORDER[ra] : 9) - (rb ? ROLE_ORDER[rb] : 9) || byName(a, b);
      }
    }
  };
  return [...containers].sort(cmp);
}

export interface ContainerEnvSection {
  /** null = containers fora do padrão (seção "Outros"). */
  env: string | null;
  containers: DockerContainerInfo[];
  running: number;
}

/** Agrupa mantendo a ordem de entrada dentro de cada seção; "Outros" vai por último. */
export function groupByEnvironment(containers: DockerContainerInfo[]): ContainerEnvSection[] {
  const map = new Map<string | null, DockerContainerInfo[]>();
  for (const c of containers) {
    const env = containerEnvName(cleanContainerName(c));
    const list = map.get(env) ?? [];
    list.push(c);
    map.set(env, list);
  }
  return [...map.entries()]
    .sort(([a], [b]) => (a === null ? 1 : b === null ? -1 : a.localeCompare(b)))
    .map(([env, list]) => ({ env, containers: list, running: list.filter((c) => c.state === 'running').length }));
}

/**
 * Grupo sintético de um ambiente INFR para reaproveitar subir/parar dos grupos: banco, WTA e WSH,
 * nessa ordem. Quem para inverte (buildStopOrder): WSH antes do banco.
 */
export function autoEnvironmentGroup(env: string, containers: DockerContainerInfo[]): { id: string; name: string; containers: string[] } {
  const names = containers
    .map(cleanContainerName)
    .filter((n) => containerEnvName(n) === env)
    .sort((a, b) => {
      const ra = containerRole(a);
      const rb = containerRole(b);
      return (ra ? ROLE_ORDER[ra] : 9) - (rb ? ROLE_ORDER[rb] : 9);
    });
  return { id: `auto-env:${env}`, name: env, containers: names };
}

/**
 * "Selecionar todos" age só nos visíveis: se todos os visíveis já estão marcados, desmarca só eles;
 * senão, marca os visíveis. Seleções escondidas pelo filtro ficam como estão.
 */
export function toggleSelectVisible(selected: ReadonlySet<string>, visible: readonly { id: string }[]): Set<string> {
  const next = new Set(selected);
  if (visible.length === 0) return next;
  const allVisibleSelected = visible.every((c) => selected.has(c.id));
  for (const c of visible) {
    if (allVisibleSelected) next.delete(c.id);
    else next.add(c.id);
  }
  return next;
}

/** Quantos selecionados o filtro atual esconde. */
export function countHiddenSelected(selected: ReadonlySet<string>, visible: readonly { id: string }[]): number {
  const ids = new Set(visible.map((c) => c.id));
  let n = 0;
  for (const id of selected) if (!ids.has(id)) n++;
  return n;
}
