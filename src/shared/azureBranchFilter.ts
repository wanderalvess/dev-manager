// Filtro por branch da aba Azure das Rotinas: só master, suporte, develop e, dentro do período, a release.

export type AzureBranchKind = 'master' | 'support' | 'release' | 'develop';

/** 'all' = tudo que interessa; 'any' = sem filtro nenhum (inclui branches de feature e de dev). */
export type AzureBranchFilterKey = AzureBranchKind | 'all' | 'any';

export interface AzureBranchConfig {
  /** Branch de suporte atual (ex.: support/38.0). Vazia = qualquer support/*. */
  supportBranch?: string;
  /** Branch de release atual (ex.: release/39.0). Vazia = qualquer release/*. */
  releaseBranch?: string;
  /** Início do período de release (AAAA-MM-DD, inclusivo). */
  releaseStart?: string;
  /** Fim do período de release (AAAA-MM-DD, inclusivo). */
  releaseEnd?: string;
}

export function normalizeBranchName(branch?: string): string {
  return (branch || '').trim().replace(/^refs\/heads\//i, '');
}

function sameBranch(a: string, b?: string): boolean {
  const other = normalizeBranchName(b);
  return other !== '' && a.toLowerCase() === other.toLowerCase();
}

/** Tipo da branch, ou null quando não é nenhuma das que interessam (feature, dev, hotfix...). */
export function classifyBranch(branch: string | undefined, config: AzureBranchConfig): AzureBranchKind | null {
  const name = normalizeBranchName(branch);
  if (!name) return null;
  const lower = name.toLowerCase();
  if (lower === 'master' || lower === 'main') return 'master';
  if (lower === 'develop') return 'develop';
  if (config.supportBranch?.trim()) {
    if (sameBranch(name, config.supportBranch)) return 'support';
  } else if (lower.startsWith('support/')) return 'support';
  if (config.releaseBranch?.trim()) {
    if (sameBranch(name, config.releaseBranch)) return 'release';
  } else if (lower.startsWith('release/')) return 'release';
  return null;
}

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

function toDayNumber(value?: string): number | null {
  const match = DATE_ONLY.exec((value || '').trim());
  if (!match) return null;
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / 86_400_000;
}

/** O botão da release só aparece dentro do período; sem nenhuma data configurada, fica escondido. */
export function isReleasePeriodActive(config: AzureBranchConfig, now: Date = new Date()): boolean {
  const start = toDayNumber(config.releaseStart);
  const end = toDayNumber(config.releaseEnd);
  if (start === null && end === null) return false;
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000;
  if (start !== null && today < start) return false;
  if (end !== null && today > end) return false;
  return true;
}

/** Botões de filtro disponíveis agora, na ordem da tela. */
export function availableBranchFilters(config: AzureBranchConfig, now: Date = new Date()): AzureBranchKind[] {
  const kinds: AzureBranchKind[] = ['master', 'support'];
  if (isReleasePeriodActive(config, now)) kinds.push('release');
  return kinds;
}

/**
 * Mantém só os itens da branch escolhida. Em 'all' ficam master, suporte, develop e (no período) release;
 * item sem branch informada aparece só em 'all' e 'any', porque não dá para saber de onde veio.
 */
export function filterByBranch<T>(
  items: T[],
  getBranch: (item: T) => string | undefined,
  key: AzureBranchFilterKey,
  config: AzureBranchConfig,
  now: Date = new Date()
): T[] {
  if (key === 'any') return items;
  const releaseVisible = isReleasePeriodActive(config, now);
  return items.filter((item) => {
    const branch = getBranch(item);
    if (!normalizeBranchName(branch)) return key === 'all';
    const kind = classifyBranch(branch, config);
    if (!kind) return false;
    if (kind === 'release' && !releaseVisible) return false;
    return key === 'all' || kind === key;
  });
}

/**
 * Fica só com o item mais recente de cada branch (ordem original preservada). Sem data, vale o primeiro da lista,
 * que a API entrega do mais novo para o mais antigo.
 */
export function latestPerBranch<T>(
  items: T[],
  getBranch: (item: T) => string | undefined,
  getDate: (item: T) => string | undefined
): T[] {
  const stamp = (item: T): number => {
    const value = Date.parse(getDate(item) || '');
    return Number.isNaN(value) ? Number.NEGATIVE_INFINITY : value;
  };
  const winners = new Map<string, T>();
  for (const item of items) {
    const key = normalizeBranchName(getBranch(item)).toLowerCase();
    const current = winners.get(key);
    if (current === undefined || stamp(item) > stamp(current)) winners.set(key, item);
  }
  const kept = new Set<T>(winners.values());
  return items.filter((item) => kept.has(item));
}
