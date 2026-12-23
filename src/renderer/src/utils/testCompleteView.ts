import { areaName, failedScenarios } from '../../../shared/testCompleteAnalysis';
import { failureReason } from '../../../shared/testCompleteText';
import type { TestCompleteLogCheck, TestCompleteRun, TestCompleteScenario } from '../../../shared/testCompleteTypes';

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

export const formatFileSize = (bytes: number): string => {
  const mb = bytes / 1024 / 1024;
  if (mb < 0.1) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${mb.toLocaleString('pt-BR', { maximumFractionDigits: mb < 10 ? 1 : 0 })} MB`;
};

/** Diferença para a execução anterior; `higherIsBetter` decide se subir é bom. */
export function describeDelta(current: number, previous: number, unit: string, higherIsBetter: boolean): { text: string; tone: 'good' | 'bad' | 'neutral' } {
  const delta = Math.round(current - previous);
  if (delta === 0) return { text: 'igual à anterior', tone: 'neutral' };
  return {
    text: `${delta > 0 ? '+' : '−'}${Math.abs(delta).toLocaleString('pt-BR')}${unit} em relação à anterior`,
    tone: delta > 0 === higherIsBetter ? 'good' : 'bad'
  };
}

/** Com a barra no fim só na raiz do disco: `C:` sozinho é a pasta atual do programa, e não `C:\`. */
export const folderOf = (filePath: string): string =>
  filePath.replace(/[\\/][^\\/]*$/, '').replace(/^([A-Za-z]:)$/, '$1\\');
