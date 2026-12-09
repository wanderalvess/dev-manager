import type { KbDivergencePair, KbDivergenceReport } from '../../../shared/knowledgeBaseTypes';

export interface ModuleCoverage {
  module: string;
  /** Documentos de código do módulo (ligados + sem TDN). */
  total: number;
  linked: number;
  unlinked: number;
  /** 0–100, arredondado. */
  percent: number;
  diverges: number;
  review: number;
  aligned: number;
}

export interface CoverageSummary {
  total: number;
  linked: number;
  unlinked: number;
  percent: number;
  diverges: number;
  review: number;
  aligned: number;
  modules: ModuleCoverage[];
  /** O servidor mandou só parte dos "sem TDN": os totais são exatos, o detalhe por módulo é parcial. */
  partialUnlinked: boolean;
}

export const NO_MODULE = '(sem módulo)';

/** Módulo de um documento de código: o campo `module` ou, sem ele, o prefixo do id ("winthor-preco:arquivo.md"). */
export function codeModule(externalId: string, module?: string): string {
  if (module?.trim()) return module.trim();
  const prefix = externalId.includes(':') ? externalId.split(':')[0].trim() : '';
  return prefix || NO_MODULE;
}

const percentOf = (part: number, total: number): number => (total === 0 ? 0 : Math.round((part / total) * 100));

/**
 * Cobertura da documentação do código: quantos documentos de código têm página do TDN ligada (como o servidor os vê) e,
 * entre os ligados, quantas comparações divergem. Um documento ligado a várias páginas conta uma vez só; para o status,
 * vale o pior par.
 */
export function buildCoverage(report: KbDivergenceReport | null): CoverageSummary {
  const modules = new Map<string, ModuleCoverage>();
  const get = (module: string): ModuleCoverage => {
    let m = modules.get(module);
    if (!m) {
      m = { module, total: 0, linked: 0, unlinked: 0, percent: 0, diverges: 0, review: 0, aligned: 0 };
      modules.set(module, m);
    }
    return m;
  };

  const worst = new Map<string, { module: string; status: KbDivergencePair['status'] }>();
  const rank: Record<KbDivergencePair['status'], number> = { diverges: 2, review: 1, aligned: 0 };
  for (const p of report?.pairs ?? []) {
    const prev = worst.get(p.code.externalId);
    if (!prev || rank[p.status] > rank[prev.status]) worst.set(p.code.externalId, { module: codeModule(p.code.externalId, p.code.module), status: p.status });
  }
  for (const { module, status } of worst.values()) {
    const m = get(module);
    m.linked += 1;
    m[status] += 1;
  }
  for (const id of report?.unlinkedCode ?? []) get(codeModule(id)).unlinked += 1;

  for (const m of modules.values()) {
    m.total = m.linked + m.unlinked;
    m.percent = percentOf(m.linked, m.total);
  }
  const list = [...modules.values()].sort((a, b) => a.percent - b.percent || b.total - a.total || a.module.localeCompare(b.module));

  const linked = worst.size;
  const unlinked = Math.max(report?.unlinkedCodeCount ?? 0, report?.unlinkedCode.length ?? 0);
  const sum = (key: 'diverges' | 'review' | 'aligned'): number => list.reduce((n, m) => n + m[key], 0);
  return {
    total: linked + unlinked,
    linked,
    unlinked,
    percent: percentOf(linked, linked + unlinked),
    diverges: sum('diverges'),
    review: sum('review'),
    aligned: sum('aligned'),
    modules: list,
    partialUnlinked: !!report && report.unlinkedCodeCount > report.unlinkedCode.length
  };
}
