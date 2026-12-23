// Da falha de um log ao cenário do projeto: o log só traz o nome da suíte, o do cenário e as pastas da árvore.
import type { ScenarioRow } from './testCompleteStepView';

const fold = (text: string): string =>
  text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const compact = (text: string): string => fold(text).replace(/ /g, '');

/**
 * Cenários com o nome que o log mostra (pelo nome no plano ou pelo do procedimento). Sem nome igual, vale o que é o começo
 * dele, como "Cenário 01" em "Cenário 01 - Venda". Entre os achados, ficam os de pastas mais parecidas com as do log.
 */
export function matchScenarios(rows: readonly ScenarioRow[], name: string, areas: readonly string[]): ScenarioRow[] {
  const wanted = compact(name);
  if (!wanted) return [];
  let found = rows.filter(({ scenario }) => compact(scenario.name) === wanted || compact(scenario.procedure) === wanted);
  if (found.length === 0) found = rows.filter(({ scenario }) => fold(scenario.name) !== '' && fold(name).startsWith(`${fold(scenario.name)} `));
  const inLog = new Set(areas.map(compact));
  const score = (row: ScenarioRow) => row.scenario.folders.filter((folder) => inLog.has(compact(folder))).length;
  const best = Math.max(0, ...found.map(score));
  return found.filter((row) => score(row) === best);
}

/** A rotina a propor: a única que tem o cenário; senão a citada no nome da suíte; senão a primeira. */
export function suggestRoutine(rows: readonly ScenarioRow[], suite: string, name: string, areas: readonly string[]): string {
  const routines = [...new Set(rows.map((row) => row.routine))];
  const having = [...new Set(matchScenarios(rows, name, areas).map((row) => row.routine))];
  if (having.length === 1) return having[0];
  const inSuite = ` ${fold(suite)} `;
  const named = (having.length ? having : routines).find((routine) => fold(routine) && inSuite.includes(` ${fold(routine)} `));
  return named ?? having[0] ?? routines[0] ?? '';
}

/** A rotina já confirmada para a suíte, se ela ainda existe nos projetos. */
export function savedRoutine(saved: Record<string, string>, suite: string, rows: readonly ScenarioRow[]): string | null {
  const key = Object.keys(saved).find((name) => fold(name) === fold(suite));
  return key !== undefined && rows.some((row) => row.routine === saved[key]) ? saved[key] : null;
}
