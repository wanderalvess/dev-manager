import { BLOCKED_STATUS, compareVersions } from './infrVersionManifest';
import type { Routine801CatalogResponse, Routine801Feature } from './types';

/** Um serviço (ou rotina web) da 801 com todas as versões do catálogo, da mais nova para a mais antiga. */
export interface Routine801Service {
  nome: string;
  descricao: string;
  codigoRotina: number;
  codigoModulo: number;
  tipoProjeto: string;
  /** Vazia: não instalado, ou a fonte não informa */
  instalada?: string;
  versoes: Routine801Feature[];
}

/** O Karaf reescreve sufixos no formato OSGi (`0.0.5-RC.8` vira `0.0.5.RC_8`): é a mesma versão. */
export const sameVersion = (a: string, b: string): boolean => {
  const norm = (v: string) => v.toLowerCase().replace(/[^0-9a-z]+/g, '.');
  return norm(a) === norm(b) || (/^[\d.]+$/.test(a) && /^[\d.]+$/.test(b) && compareVersions(a, b) === 0);
};

export type Routine801List = 'updates' | 'current' | 'available';

export const isReleased = (f: Pick<Routine801Feature, 'status'>): boolean => f.status === 'LIBERADO';
const isBlocked = (f: Pick<Routine801Feature, 'status'>): boolean => BLOCKED_STATUS.has(String(f.status).toUpperCase());

export function channelLabel(status: string): string {
  if (status === 'LIBERADO') return 'liberada';
  if (status === 'APROVADO') return 'aprovada';
  if (BLOCKED_STATUS.has(String(status).toUpperCase())) return 'bloqueada';
  return 'homologação';
}

const byNewest = (a: Routine801Feature, b: Routine801Feature) => compareVersions(b.versao, a.versao);

/**
 * O catálogo traz uma linha por versão; aqui vira uma por serviço. `versaoAnterior` só vale como instalada no catálogo de
 * atualizações: no de instalações o WTA repete nela a própria versão da linha.
 */
export function groupRoutine801(catalog: Routine801CatalogResponse, kind: 'updates' | 'installs'): Routine801Service[] {
  const byName = new Map<string, Routine801Feature[]>();
  for (const f of catalog.funcionalidades) {
    if (!f.nome || !f.versao) continue;
    const list = byName.get(f.nome);
    if (list) list.push(f);
    else byName.set(f.nome, [f]);
  }
  return [...byName.values()].map((list) => {
    const versoes = [...list].sort(byNewest);
    const first = versoes[0];
    const instalada = kind === 'updates' ? versoes.find((v) => v.versaoAnterior)?.versaoAnterior : undefined;
    return {
      nome: first.nome,
      descricao: first.descricao,
      codigoRotina: first.codigoRotina,
      codigoModulo: first.codigoModulo,
      tipoProjeto: String(first.tipoProjeto),
      ...(instalada ? { instalada } : {}),
      versoes: instalada ? versoes.filter((v) => compareVersions(v.versao, instalada) > 0) : versoes
    };
  }).filter((s) => s.versoes.length > 0);
}

/** A liberada mais nova; sem nenhuma, a mais nova que não esteja bloqueada. */
export function suggestVersion(service: Pick<Routine801Service, 'versoes'>): Routine801Feature | undefined {
  return service.versoes.find(isReleased) ?? service.versoes.find((v) => !isBlocked(v));
}

export function filterRoutine801Services(services: Routine801Service[], search: string, onlyReleased: boolean): Routine801Service[] {
  const q = search.trim().toLowerCase();
  return services.filter((s) => {
    if (onlyReleased && !s.versoes.some(isReleased)) return false;
    return !q || s.nome.toLowerCase().includes(q) || s.descricao.toLowerCase().includes(q) || (s.codigoRotina > 0 && String(s.codigoRotina).includes(q));
  });
}

export interface InstalledFeature {
  nome: string;
  versao: string;
}

/** Instalados no Karaf que não têm atualização no catálogo: só os do WinThor, um por nome (a versão mais nova). */
export function currentServices(installed: InstalledFeature[], updates: Routine801Service[]): Routine801Service[] {
  const pending = new Set(updates.map((u) => u.nome));
  const newest = new Map<string, string>();
  for (const f of installed) {
    if (!/^winthor-/.test(f.nome) || pending.has(f.nome)) continue;
    const known = newest.get(f.nome);
    if (!known || compareVersions(f.versao, known) > 0) newest.set(f.nome, f.versao);
  }
  return [...newest]
    .map(([nome, versao]) => ({ nome, descricao: nome, codigoRotina: 0, codigoModulo: 0, tipoProjeto: 'SERVICO', instalada: versao, versoes: [] }))
    .sort((a, b) => a.nome.localeCompare(b.nome));
}

export interface InstallCheck {
  nome: string;
  versao: string;
  state: 'confirmed' | 'unchanged' | 'unknown';
  /** Versão que ficou, quando a leitura a informa */
  encontrada?: string;
}

/** O que ficou instalado depois do pedido: pela lista do Karaf, se houver; senão pelos dois catálogos relidos. */
export function checkInstalled(
  requested: InstalledFeature[],
  installed: InstalledFeature[] | null,
  updates: Routine801CatalogResponse | null,
  installs: Routine801CatalogResponse | null
): InstallCheck[] {
  return requested.map(({ nome, versao }) => {
    if (installed) {
      const found = installed.filter((f) => f.nome === nome).map((f) => f.versao).sort((a, b) => compareVersions(b, a));
      if (found.some((v) => sameVersion(v, versao))) return { nome, versao, state: 'confirmed' };
      return { nome, versao, state: 'unchanged', ...(found[0] ? { encontrada: found[0] } : {}) };
    }
    const previous = updates?.funcionalidades.find((f) => f.nome === nome && f.versaoAnterior)?.versaoAnterior;
    if (previous) return { nome, versao, encontrada: previous, state: sameVersion(previous, versao) ? 'confirmed' : 'unchanged' };
    // Ainda oferecido para instalar: não entrou
    if (installs?.funcionalidades.some((f) => f.nome === nome)) return { nome, versao, state: 'unchanged' };
    return { nome, versao, state: 'unknown' };
  });
}
