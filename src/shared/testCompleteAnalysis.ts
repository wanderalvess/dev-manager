import type { TestCompleteDivergence, TestCompleteRun, TestCompleteScenario } from './testCompleteTypes';

export const DEFAULT_AREA_LEVELS = 3;
export const ROOT_AREA_LABEL = '(raiz)';
export const UNKNOWN_FIELD_LABEL = '(campo não informado)';
/** Mensagens iguais até aqui contam como o mesmo erro: o final costuma trazer caminho ou identificador do caso. */
const MESSAGE_KEY_LENGTH = 100;

export interface TestCompleteCounts {
  passed: number;
  warning: number;
  failed: number;
  other: number;
  total: number;
}

export interface TestCompleteArea {
  name: string;
  counts: TestCompleteCounts;
}

export interface DivergentField {
  field: string;
  scenarios: number;
  occurrences: number;
  /** Do par mais repetido para o menos. */
  examples: { expected: string; actual: string; count: number }[];
}

export interface FieldCombination {
  /** Vazio: o cenário falhou sem nenhuma divergência de valor. */
  fields: string[];
  scenarios: number;
  /** Fração das falhas coberta até esta linha, de 0 a 1. */
  accumulated: number;
}

export interface FailureCauses {
  failures: number;
  /** Falhas que chegaram à validação e acharam valor diferente do esperado. */
  reachedValidation: number;
  fields: DivergentField[];
  otherErrors: { message: string; scenarios: number }[];
  combinations: FieldCombination[];
}

export interface FailureConcentration {
  failures: number;
  /** Menor grupo de áreas que soma metade das falhas ou mais. */
  topAreas: { names: string[]; failures: number; totalAreas: number } | null;
  /** Conjunto de campos que, sozinho, explica mais cenários com falha. */
  topCombination: { fields: string[]; scenarios: number } | null;
  stoppedBeforeValidation: number;
}

const isDivergence = (error: { kind: string }): error is TestCompleteDivergence => error.kind === 'divergence';
const byText = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { numeric: true });

export function countByStatus(scenarios: readonly TestCompleteScenario[]): TestCompleteCounts {
  const counts: TestCompleteCounts = { passed: 0, warning: 0, failed: 0, other: 0, total: scenarios.length };
  for (const scenario of scenarios) counts[scenario.status] += 1;
  return counts;
}

export function areaName(scenario: TestCompleteScenario, levels: number = DEFAULT_AREA_LEVELS): string {
  return scenario.areas.slice(0, levels).join(' › ') || ROOT_AREA_LABEL;
}

export function groupByArea(scenarios: readonly TestCompleteScenario[], levels: number = DEFAULT_AREA_LEVELS): TestCompleteArea[] {
  const areas = new Map<string, TestCompleteScenario[]>();
  for (const scenario of scenarios) {
    const name = areaName(scenario, levels);
    const list = areas.get(name);
    if (list) list.push(scenario);
    else areas.set(name, [scenario]);
  }
  return [...areas]
    .map(([name, list]) => ({ name, counts: countByStatus(list) }))
    .sort((a, b) => b.counts.failed - a.counts.failed || b.counts.total - a.counts.total || byText(a.name, b.name));
}

/** Campos divergentes do cenário, sem repetição e em ordem alfabética. */
export function divergentFields(scenario: TestCompleteScenario): string[] {
  return [...new Set(scenario.errors.filter(isDivergence).map((e) => e.field || UNKNOWN_FIELD_LABEL))].sort(byText);
}

/** Troca números por "#", para o mesmo erro em objetos diferentes contar uma vez só. */
export const generalizeMessage = (message: string): string => message.replace(/\d+/g, '#');

export function failedScenarios(run: TestCompleteRun): TestCompleteScenario[] {
  return run.scenarios.filter((s) => s.status === 'failed');
}

function rankFields(failures: readonly TestCompleteScenario[]): DivergentField[] {
  const fields = new Map<string, DivergentField>();
  for (const scenario of failures) {
    const counted = new Set<string>();
    for (const error of scenario.errors.filter(isDivergence)) {
      const name = error.field || UNKNOWN_FIELD_LABEL;
      const entry = fields.get(name) ?? { field: name, scenarios: 0, occurrences: 0, examples: [] };
      fields.set(name, entry);
      entry.occurrences += 1;
      // Conta por cenário, e não por nome: nomes repetidos em áreas diferentes são cenários diferentes.
      if (!counted.has(name)) entry.scenarios += 1;
      counted.add(name);
      const example = entry.examples.find((e) => e.expected === error.expected && e.actual === error.actual);
      if (example) example.count += 1;
      else entry.examples.push({ expected: error.expected, actual: error.actual, count: 1 });
    }
  }
  for (const entry of fields.values()) entry.examples.sort((a, b) => b.count - a.count);
  return [...fields.values()].sort((a, b) => b.scenarios - a.scenarios || b.occurrences - a.occurrences || byText(a.field, b.field));
}

function rankOtherErrors(failures: readonly TestCompleteScenario[]): FailureCauses['otherErrors'] {
  const errors = new Map<string, { message: string; scenarios: number }>();
  for (const scenario of failures) {
    const messages = new Map<string, string>();
    for (const error of scenario.errors) {
      if (error.kind !== 'other') continue;
      const message = generalizeMessage(error.message);
      const key = message.slice(0, MESSAGE_KEY_LENGTH);
      if (!messages.has(key)) messages.set(key, message);
    }
    for (const [key, message] of messages) {
      const entry = errors.get(key);
      if (entry) entry.scenarios += 1;
      else errors.set(key, { message, scenarios: 1 });
    }
  }
  return [...errors.values()].sort((a, b) => b.scenarios - a.scenarios || byText(a.message, b.message));
}

function rankCombinations(failures: readonly TestCompleteScenario[]): FieldCombination[] {
  const groups = new Map<string, { fields: string[]; scenarios: number }>();
  for (const scenario of failures) {
    const fields = divergentFields(scenario);
    const key = JSON.stringify(fields);
    const entry = groups.get(key);
    if (entry) entry.scenarios += 1;
    else groups.set(key, { fields, scenarios: 1 });
  }
  let sum = 0;
  return [...groups.values()]
    .sort((a, b) => b.scenarios - a.scenarios || byText(a.fields.join(), b.fields.join()))
    .map((entry) => ({ ...entry, accumulated: (sum += entry.scenarios) / failures.length }));
}

export function analyzeFailureCauses(run: TestCompleteRun): FailureCauses {
  const failures = failedScenarios(run);
  return {
    failures: failures.length,
    reachedValidation: failures.filter((s) => s.errors.some(isDivergence)).length,
    fields: rankFields(failures),
    otherErrors: rankOtherErrors(failures),
    combinations: rankCombinations(failures)
  };
}

/** Responde "onde está a concentração": por onde começar a olhar as falhas. */
export function findConcentration(run: TestCompleteRun, levels: number = DEFAULT_AREA_LEVELS): FailureConcentration {
  const causes = analyzeFailureCauses(run);
  const areas = groupByArea(run.scenarios, levels);
  const names: string[] = [];
  let failures = 0;
  for (const area of areas) {
    if (failures * 2 >= causes.failures) break;
    names.push(area.name);
    failures += area.counts.failed;
  }
  const top = causes.combinations.find((c) => c.fields.length > 0);
  return {
    failures: causes.failures,
    topAreas: names.length > 0 ? { names, failures, totalAreas: areas.length } : null,
    topCombination: top ? { fields: top.fields, scenarios: top.scenarios } : null,
    stoppedBeforeValidation: causes.failures - causes.reachedValidation
  };
}
