/**
 * Lógica pura extraída de ContainersPage.tsx: parsing de strings de porta do Docker,
 * derivação da topologia da stack WinThor (Oracle/WTA/WSH) e montagem de slots de
 * Ambiente. Extraída para ser testável sem precisar renderizar o componente.
 */
import type {
  ContainerEnvironment,
  ContainerEnvironmentSlot,
  DockerContainerInfo,
  DockerContainerPortBinding
} from '../../../shared/types';
import { winthorVersionPorts } from '../../../shared/infrWinthorVersion';
import { firstHostPort } from '../../../shared/infrActiveEnv';

export interface PortLink {
  hostPort: number;
  containerPort: number;
  protocol: string;
}

/**
 * Extrai os pares hostPort/containerPort/protocol da string de portas do `docker ps`
 * (ex: "0.0.0.0:5432->5432/tcp, :::5432->5432/tcp").
 */
export function parsePortLinks(portsStr: string): PortLink[] {
  if (!portsStr) return [];
  const regex = /(?:[\d.]+::?|\[::\]:)?(\d+)->(\d+)\/([a-z]+)/gi;
  const matches: PortLink[] = [];
  let match;
  while ((match = regex.exec(portsStr)) !== null) {
    matches.push({
      hostPort: parseInt(match[1], 10),
      containerPort: parseInt(match[2], 10),
      protocol: match[3]
    });
  }
  return matches;
}

/**
 * Extrai a porta do host mapeada para o listener Oracle. Com o container parado não há mapeamento:
 * o nome por versão (oracle-39) dá a porta da versão (1539); sem isso fica 1521, a do Oracle.
 */
export function extractOraclePort(portsStr?: string, containerName?: string): string {
  const fallback = () => {
    const version = /^\/?oracle-(\d{2,3})$/.exec(containerName?.trim() ?? '')?.[1];
    return version ? String(winthorVersionPorts(version).oracle) : '1521';
  };
  if (!portsStr) return fallback();
  const match = portsStr.match(/(?:[\d.]+::?|\[::\]:)?(\d+)->1521/);
  if (match && match[1]) return match[1];
  const directMatch = portsStr.match(/(\d+):1521/);
  if (directMatch && directMatch[1]) return directMatch[1];
  return fallback();
}

/** Extrai a porta do host mapeada para o WTA (padrão: 8080). */
export function extractWtaPort(ports?: string): number {
  if (!ports) return 8080;
  const match = ports.match(/0\.0\.0\.0:(\d+)->8080/);
  if (match) return parseInt(match[1], 10);
  const altMatch = ports.match(/:(\d+)->/);
  if (altMatch) return parseInt(altMatch[1], 10);
  return 8080;
}

/** Bloco oficial tnsnames.ora para conexão local ao Oracle. */
export function getOracleTnsConfig(port = '1521', alias = 'LOCAL_DOCKER', sid = 'XE'): string {
  return `${alias} =
  (DESCRIPTION =
    (ADDRESS = (PROTOCOL = TCP)(HOST = localhost)(PORT = ${port}))
    (CONNECT_DATA =
      (SERVER = DEDICATED)
      (SERVICE_NAME = ${sid})
    )
  )`;
}

/** Filtra containers pelo termo de busca (nome, imagem, id ou portas), case-insensitive. */
export function filterContainers(containers: DockerContainerInfo[], filter: string): DockerContainerInfo[] {
  if (!filter) return containers;
  const lower = filter.toLowerCase();
  return containers.filter(
    (c) =>
      c.names.toLowerCase().includes(lower) ||
      c.image.toLowerCase().includes(lower) ||
      c.id.toLowerCase().includes(lower) ||
      c.ports.toLowerCase().includes(lower)
  );
}

export interface FlatPortBinding {
  containerPort: string;
  protocol: string;
  hostIp?: string;
  hostPort: string;
}

/**
 * Achata o dicionário de portas do `docker inspect` (chave "containerPort/protocolo" ->
 * lista de bindings de host) em uma lista plana, pronta para exibição.
 */
export function flattenPortBindings(
  ports: Record<string, DockerContainerPortBinding[] | null> | undefined
): FlatPortBinding[] {
  return Object.entries(ports || {}).flatMap(([key, bindings]) => {
    const [containerPort, protocol] = key.split('/');
    return (bindings || []).map((b) => ({
      containerPort,
      protocol: protocol || 'tcp',
      hostIp: b.hostIp,
      hostPort: b.hostPort
    }));
  });
}

export interface StackTopologyNode {
  container: DockerContainerInfo | null;
  name: string;
  running: boolean;
  port: string;
  exists: boolean;
  /** Linha de apoio do cartão (ambiente local: por onde está rodando, o que não foi achado) */
  hint?: string;
  /** Selo quando não existe; o padrão é NÃO CRIADO (containers) */
  absentLabel?: string;
  /** Existe, mas não é daqui (banco do ambiente local em container ou em outro servidor): o Hub não liga nem para */
  external?: boolean;
}

export interface StackTopology {
  oracle: StackTopologyNode;
  wta: StackTopologyNode;
  wsh: StackTopologyNode;
  isStackComplete: boolean;
  hasMissingDependency: boolean;
}

/**
 * Deriva o estado da stack WinThor (Oracle -> WTA -> WSH) a partir da lista de containers. Com um ambiente ativo,
 * usa os containers oracle-, wta- e wsh-<ambiente>; sem ele (ou se nenhum existe), procura pelos nomes.
 */
export function computeStackTopology(containers: DockerContainerInfo[], activeEnv?: string): StackTopology {
  const exact = (role: string) => (activeEnv ? containers.find((c) => c.names.replace(/^\//, '') === `${role}-${activeEnv}`) : undefined);
  const pinned = { oracle: exact('oracle'), wta: exact('wta'), wsh: exact('wsh') };
  const usePinned = !!(pinned.oracle || pinned.wta || pinned.wsh);
  const oracle = usePinned ? pinned.oracle : containers.find((c) => c.names.toLowerCase().includes('oracle'));
  const wta = usePinned ? pinned.wta : containers.find((c) => c.names.toLowerCase().includes('wta') || c.names.toLowerCase().includes('linux'));
  const wsh = usePinned ? pinned.wsh : containers.find((c) => c.names.toLowerCase().includes('wsh'));

  const oracleRunning = oracle?.state === 'running';
  const wtaRunning = wta?.state === 'running';
  const wshRunning = wsh?.state === 'running';

  const isStackComplete = Boolean(oracle && wta && oracleRunning && wtaRunning && (!wsh || wshRunning));
  const hasMissingDependency = Boolean((wtaRunning || wshRunning) && !oracleRunning);

  return {
    oracle: {
      container: oracle || null,
      name: oracle ? oracle.names.replace(/^\//, '') : 'oracle-winthor',
      running: oracleRunning,
      port: extractOraclePort(oracle?.ports),
      exists: Boolean(oracle)
    },
    wta: {
      container: wta || null,
      name: wta ? wta.names.replace(/^\//, '') : 'linux-winthor',
      running: wtaRunning,
      port: String(extractWtaPort(wta?.ports)),
      exists: Boolean(wta)
    },
    wsh: {
      container: wsh || null,
      name: wsh ? wsh.names.replace(/^\//, '') : 'wsh-winthor',
      running: wshRunning,
      port: String(firstHostPort(wsh?.ports) ?? ''),
      exists: Boolean(wsh)
    },
    isStackComplete,
    hasMissingDependency
  };
}

/** Monta os slots de um Ambiente a partir do preset escolhido ou dos containers atuais. */
export function buildEnvironmentSlots(
  presetType: 'current' | 'doc' | 'infr',
  containers: DockerContainerInfo[]
): ContainerEnvironmentSlot[] {
  if (presetType === 'doc') {
    return [
      { id: '1', name: 'oracle-local', delay: 30 },
      { id: '2', name: 'wta-local', delay: 10 },
      { id: '3', name: 'wsh-local' }
    ];
  }
  if (presetType === 'infr') {
    return [
      { id: '1', name: 'oracle-winthor', delay: 45 },
      { id: '2', name: 'linux-winthor', delay: 15 },
      { id: '3', name: 'wsh-winthor' }
    ];
  }

  const oracleContainer = containers.find((c) => c.names.toLowerCase().includes('oracle'));
  const wtaContainer = containers.find((c) => c.names.toLowerCase().includes('wta') || c.names.toLowerCase().includes('linux-winthor'));
  const wshContainer = containers.find((c) => c.names.toLowerCase().includes('wsh'));

  return [
    { id: '1', name: oracleContainer ? oracleContainer.names.replace(/^\//, '') : 'oracle-local', delay: 30 },
    { id: '2', name: wtaContainer ? wtaContainer.names.replace(/^\//, '') : 'wta-local', delay: 10 },
    ...(wshContainer ? [{ id: '3', name: wshContainer.names.replace(/^\//, '') }] : [])
  ];
}

/** Extrai os nomes limpos de todos os containers de um grupo/ambiente. */
export function getGroupContainerNames(group: ContainerEnvironment): string[] {
  if (!group || !Array.isArray(group.containers)) return [];
  return group.containers
    .map((item) => {
      if (typeof item === 'string') return item.replace(/^\//, '').trim();
      if (item && typeof item === 'object' && item.name) return item.name.replace(/^\//, '').trim();
      return '';
    })
    .filter((n): n is string => Boolean(n && n.length > 0));
}

export interface GroupStatusSummary {
  total: number;
  running: number;
  stopped: number;
  isAllRunning: boolean;
  isNoneRunning: boolean;
}

/** Calcula o status em tempo real dos containers pertencentes a um grupo. */
export function computeGroupStatus(
  group: ContainerEnvironment,
  containers: DockerContainerInfo[]
): GroupStatusSummary {
  const names = getGroupContainerNames(group);
  if (names.length === 0) {
    return { total: 0, running: 0, stopped: 0, isAllRunning: false, isNoneRunning: true };
  }

  let running = 0;
  for (const name of names) {
    const found = containers.find((c) => {
      const cName = c.names.replace(/^\//, '').trim();
      return cName.toLowerCase() === name.toLowerCase();
    });
    if (found && found.state === 'running') {
      running++;
    }
  }

  const total = names.length;
  const stopped = total - running;
  return {
    total,
    running,
    stopped,
    isAllRunning: total > 0 && running === total,
    isNoneRunning: running === 0
  };
}

/** Converte lista ordenada de containers e delays em slots prontos para ContainerEnvironment. */
export function buildEnvironmentSlotsFromList(
  items: { name: string; delay?: number }[]
): ContainerEnvironmentSlot[] {
  return items.map((item, idx) => ({
    id: String(idx + 1),
    name: item.name.replace(/^\//, '').trim(),
    ...(item.delay && item.delay > 0 ? { delay: item.delay } : {})
  }));
}
