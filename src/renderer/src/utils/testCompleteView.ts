import { areaName, divergentFields, failedScenarios, UNKNOWN_FIELD_LABEL } from '../../../shared/testCompleteAnalysis';
import type { TestCompleteDivergence, TestCompleteLogCheck, TestCompleteRun, TestCompleteScenario, TestCompleteStatus } from '../../../shared/testCompleteTypes';

export const STATUS_LABEL: Record<TestCompleteStatus, string> = {
  passed: 'Aprovado',
  warning: 'Alerta',
  failed: 'Falha',
  other: 'Outro'
};

export const AREA_LEVEL_OPTIONS = [1, 2, 3, 4, 5] as const;

/** Recorte da lista de falhas. Os campos se somam: vazio mostra todas. */
export interface FailureFilter {
  text: string;
  /** Rótulo do recorte vindo de um clique ("Onde está a concentração", áreas, campos). */
  label: string;
  areas?: string[];
  /** Cenários que divergem neste campo, entre outros. */
  field?: string;
  /** Cenários que divergem exatamente nestes campos; vazio = pararam antes da validação. */
  exactFields?: string[];
}

export const NO_FILTER: FailureFilter = { text: '', label: '' };

const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export const divergenceText = ({ expected, actual }: Pick<TestCompleteDivergence, 'expected' | 'actual'>): string =>
  `${expected || '(vazio)'} → ${actual || '(vazio)'}`;

/** Por que o cenário falhou: os campos e, em `details`, cada valor divergente ou o primeiro erro. */
export function failureReason(scenario: TestCompleteScenario): { fields: string[]; details: string[] } {
  const fields = divergentFields(scenario);
  const divergences = scenario.errors.filter((e): e is TestCompleteDivergence => e.kind === 'divergence');
  if (divergences.length > 0) {
    const lines = divergences.map((e) => (fields.length > 1 ? `${e.field || UNKNOWN_FIELD_LABEL}: ${divergenceText(e)}` : divergenceText(e)));
    return { fields, details: [...new Set(lines)] };
  }
  const other = scenario.errors.find((e) => e.message);
  return { fields, details: [other?.message || 'O log não traz a mensagem de erro.'] };
}

export function filterFailures(run: TestCompleteRun, filter: FailureFilter, levels: number): TestCompleteScenario[] {
  const text = normalize(filter.text.trim());
  const exact = filter.exactFields && JSON.stringify(filter.exactFields);
  return failedScenarios(run).filter((scenario) => {
    if (filter.areas && !filter.areas.includes(areaName(scenario, levels))) return false;
    const { fields, details } = failureReason(scenario);
    if (filter.field !== undefined && !fields.includes(filter.field)) return false;
    if (exact !== undefined && JSON.stringify(fields) !== exact) return false;
    return !text || normalize([...scenario.areas, scenario.name, ...fields, ...details].join(' ')).includes(text);
  });
}

/** Logs da lista na ordem em que serão comparados; os que ainda não têm data (na fila ou com problema) ficam no fim. */
export function sortByLogStart<T extends { check: TestCompleteLogCheck | null }>(rows: readonly T[]): T[] {
  const start = (row: T) => row.check?.log?.startedAt ?? Infinity;
  return [...rows].sort((a, b) => (start(a) === start(b) ? 0 : start(a) - start(b)));
}

export function formatStart(startedAt: number | null, withTime = true): string {
  if (startedAt === null) return 'sem data';
  const options: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' };
  return new Date(startedAt)
    .toLocaleString('pt-BR', withTime ? { ...options, hour: '2-digit', minute: '2-digit' } : options)
    .replace(',', '');
}

export function formatPercent(part: number, total: number): string {
  if (total === 0) return '-';
  const value = (part / total) * 100;
  // 99,6% não pode virar "100%" com falha na tela, nem 0,3% virar "0%".
  if (value > 99 && value < 100) return '99%';
  if (value > 0 && value < 1) return '1%';
  return `${Math.round(value)}%`;
}

export const formatDuration = (minutes: number | null): string => (minutes === null ? '-' : `${Math.round(minutes).toLocaleString('pt-BR')} min`);

export const formatFileSize = (bytes: number): string => {
  const mb = bytes / 1024 / 1024;
  if (mb < 0.1) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${mb.toLocaleString('pt-BR', { maximumFractionDigits: mb < 10 ? 1 : 0 })} MB`;
};

export const plural = (count: number, one: string, many: string): string => `${count.toLocaleString('pt-BR')} ${count === 1 ? one : many}`;

/** Diferença para a execução anterior; `higherIsBetter` decide se subir é bom. */
export function describeDelta(current: number, previous: number, unit: string, higherIsBetter: boolean): { text: string; tone: 'good' | 'bad' | 'neutral' } {
  const delta = Math.round(current - previous);
  if (delta === 0) return { text: 'igual à anterior', tone: 'neutral' };
  return {
    text: `${delta > 0 ? '+' : '−'}${Math.abs(delta).toLocaleString('pt-BR')}${unit} em relação à anterior`,
    tone: delta > 0 === higherIsBetter ? 'good' : 'bad'
  };
}
