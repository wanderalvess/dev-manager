import type { TautCoverageReport, TautProjectStatus, TautSpecSummary } from '../../../shared/types';

export type TautCoverageStatusFilter = 'all' | 'automated' | 'pending';

export function toggleTautTag(tags: string[], tag: string): string[] {
  return tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags, tag];
}

/** Junta as tags selecionadas com as digitadas (separadas por vírgula), sem duplicar. */
export function buildEffectiveTagsString(selectedTags: string[], customTagInput: string): string {
  const list = [...selectedTags];
  if (customTagInput.trim()) {
    customTagInput.split(',').forEach((t) => {
      const clean = t.trim();
      if (clean && !list.includes(clean)) list.push(clean);
    });
  }
  return list.join(',');
}

export function filterCoverageItems(
  report: TautCoverageReport | null,
  search: string,
  statusFilter: TautCoverageStatusFilter
): TautCoverageReport['items'] {
  if (!report) return [];
  return report.items.filter((item) => {
    const matchSearch =
      !search ||
      item.key.toLowerCase().includes(search.toLowerCase()) ||
      (item.filePath && item.filePath.toLowerCase().includes(search.toLowerCase()));

    const matchStatus = statusFilter === 'all' || item.status === statusFilter;

    return matchSearch && matchStatus;
  });
}

/** Endereço que o projeto usa quando o .env não informa outro. */
export const TAUT_DEFAULT_BASE_URL = 'http://localhost:8889';

/** Fatos do projeto encontrado, na ordem em que aparecem na linha de estado. O que falta é dito, não escondido. */
export function describeTautProject(status: TautProjectStatus, specs: Pick<TautSpecSummary, 'testCount'>[]): string[] {
  const env = status.envVariables;
  return [
    status.projectPath,
    status.cypressVersion ? `Cypress ${status.cypressVersion}` : 'Cypress não detectado',
    ...(status.hasCypressConfig ? [] : ['sem arquivo de configuração do Cypress']),
    env?.hasOracleConnectString ? `Oracle ${env.oracleConnectString ?? 'definido'}` : 'Oracle não definido no .env',
    env?.baseUrl ? `WTA ${env.baseUrl}` : `endereço do WTA não definido (padrão ${TAUT_DEFAULT_BASE_URL})`,
    `${specs.length} arquivo(s), ${countSpecTests(specs)} teste(s)`
  ];
}

export function countSpecTests(specs: Pick<TautSpecSummary, 'testCount'>[]): number {
  return specs.reduce((acc, s) => acc + s.testCount, 0);
}
