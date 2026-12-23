import { divergentFields, UNKNOWN_FIELD_LABEL, type FailureConcentration } from './testCompleteAnalysis';
import type { TestCompleteDivergence, TestCompleteScenario, TestCompleteStatus } from './testCompleteTypes';

// Textos usados pela tela e pelo relatório exportado, para os dois dizerem a mesma coisa.

export const STATUS_LABEL: Record<TestCompleteStatus, string> = {
  passed: 'Aprovado',
  warning: 'Alerta',
  failed: 'Falha',
  other: 'Outro'
};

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

export const plural = (count: number, one: string, many: string): string => `${count.toLocaleString('pt-BR')} ${count === 1 ? one : many}`;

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

export interface ConcentrationItem {
  kind: 'areas' | 'combination' | 'stopped';
  value: string;
  title: string;
  detail: string;
}

/** Frases de "Onde está a concentração", só para o que existe nesta execução. */
export function describeConcentration(concentration: FailureConcentration): ConcentrationItem[] {
  const { failures, topAreas, topCombination, stoppedBeforeValidation } = concentration;
  const items: ConcentrationItem[] = [];
  if (topAreas) {
    items.push({
      kind: 'areas',
      value: `${topAreas.failures} de ${failures}`,
      title: topAreas.totalAreas === 1 ? 'falhas na única área' : `falhas em ${topAreas.names.length} das ${topAreas.totalAreas} áreas`,
      detail: topAreas.names.join(' · ')
    });
  }
  if (topCombination) {
    items.push({
      kind: 'combination',
      value: plural(topCombination.scenarios, 'cenário', 'cenários'),
      title: `${topCombination.scenarios === 1 ? 'falha' : 'falham'} só por ${topCombination.fields.join(', ')}`,
      detail: 'Uma correção pode resolver todos. Confira primeiro a regra ou a massa de dados.'
    });
  }
  if (stoppedBeforeValidation > 0) {
    items.push({
      kind: 'stopped',
      value: `${stoppedBeforeValidation} de ${failures}`,
      title: stoppedBeforeValidation === 1 ? 'parou antes da validação' : 'pararam antes da validação',
      detail: 'Erro de tela, objeto ou script. Confira o ambiente antes de abrir defeito de produto.'
    });
  }
  return items;
}
