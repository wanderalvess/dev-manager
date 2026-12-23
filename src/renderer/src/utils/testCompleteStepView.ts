// Arrumação do passo a passo do TestComplete para a tela: itens repetidos, valores a informar, SQL e lista de cenários.
import type { TestCompletePlanScenario, TestCompleteProjectListing } from '../../../shared/testCompleteProjectTypes';
import { checkedColumns } from '../../../shared/testCompleteStepSummary';
import type { TestCompleteStep, TestCompleteStepAction, TestCompleteTable } from '../../../shared/testCompleteStepTypes';
import { unknownNames } from '../../../shared/testCompleteUnknown';
import { fieldPiece, fillText, isScreenTarget, plainText } from './testCompleteStepText';
import type { StepTextOptions } from './testCompleteStepText';

export interface StepGroup {
  /** O primeiro dos passos juntados; é ele que a tela descreve. */
  step: TestCompleteStep;
  last: number;
  count: number;
  /** Ações cujo valor muda de um item para outro, por posição. */
  varying: number[];
  columns: string[];
  rows: string[][];
}

const valueOf = (action: TestCompleteStepAction): string | null => ('value' in action ? action.value : null);

/** Dois passos com a mesma assinatura fazem a mesma coisa, mudando só os valores. */
function signature(step: TestCompleteStep): string | null {
  if (step.kind !== 'screen' || step.queries.length || step.expected.length || step.notices.length) return null;
  const actions = step.actions.map((a) => (a.type === 'message' ? a : { ...a, value: undefined }));
  return JSON.stringify([step.part, step.unit, step.procedure, actions]);
}

function columnLabel(action: TestCompleteStepAction, { fieldNames }: StepTextOptions): string {
  if (action.type === 'message' || !('target' in action)) return 'Valor';
  return isScreenTarget(action.target) ? 'Digitar' : plainText([fieldPiece(action.target, fieldNames)]);
}

/** Passos iguais em seguida viram um só, com o que muda numa tabela. */
export function groupRepeated(steps: readonly TestCompleteStep[], options: StepTextOptions): StepGroup[] {
  const runs: TestCompleteStep[][] = [];
  let previous: string | null = null;
  for (const step of steps) {
    const current = signature(step);
    if (current !== null && current === previous) runs[runs.length - 1].push(step);
    else runs.push([step]);
    previous = current;
  }
  return runs.map((run) => {
    const [step] = run;
    const varying = step.actions.flatMap((action, i) => (run.some((s) => valueOf(s.actions[i]) !== valueOf(action)) ? [i] : []));
    return {
      step,
      last: run[run.length - 1].number,
      count: run.length,
      varying,
      columns: varying.map((i) => columnLabel(step.actions[i], options)),
      rows: varying.length ? run.map((s) => varying.map((i) => fillText(valueOf(s.actions[i]) ?? '', options.values))) : []
    };
  });
}

/** Valores que a automação só calcula na hora e a pessoa precisa informar, na ordem em que aparecem. */
export function neededValues(steps: readonly TestCompleteStep[]): string[] {
  const texts = steps.flatMap((step) => [
    ...step.queries.flatMap((q) => [q.previewSql ?? '', q.sql]),
    ...step.actions.map((a) => (a.type === 'message' ? '' : (valueOf(a) ?? ''))),
    ...step.expected.flatMap((t) => t.rows.flat())
  ]);
  return [...new Set(texts.flatMap(unknownNames))];
}

const CLAUSE = /^(from|where|and|or|order by|group by|having|set|values|union)\b/i;

/** Quebra o SQL nas cláusulas, sem tocar no que está entre aspas ou parênteses. */
export function formatSql(sql: string): string {
  let out = '';
  let quote = false;
  let depth = 0;
  for (let i = 0; i < sql.length; i++) {
    const char = sql[i];
    if (char === "'") quote = !quote;
    else if (!quote && char === '(') depth++;
    else if (!quote && char === ')') depth--;
    const clause = char === ' ' && !quote && depth === 0 ? CLAUSE.exec(sql.slice(i + 1, i + 12)) : null;
    out += clause ? `\n${/^(and|or)$/i.test(clause[1]) ? '  ' : ''}` : char;
  }
  return `${out.trimEnd().replace(/;$/, '')};`;
}

export interface ExpectedView {
  columns: string[];
  rows: string[][];
  /** Campos zerados ou vazios em todas as linhas, que ficam recolhidos. */
  zeros: { column: string; value: string }[];
}

const isZero = (value: string): boolean => /^\s*(0+([.,]0+)?)?\s*$/.test(value);

export function expectedView(table: TestCompleteTable, values: ReadonlyMap<string, string>): ExpectedView {
  const { columns, rows } = checkedColumns(table);
  const zero = columns.map((_, i) => rows.length > 0 && rows.every((row) => isZero(row[i] ?? '')));
  return {
    columns: columns.filter((_, i) => !zero[i]),
    rows: rows.map((row) => row.filter((_, i) => !zero[i]).map((cell) => fillText(cell, values))),
    zeros: columns.flatMap((column, i) => (zero[i] ? [{ column, value: rows[0][i] ?? '' }] : []))
  };
}

export interface ScenarioRow {
  key: string;
  projectId: string;
  routine: string;
  /** Nome da pasta do projeto, para separar as cópias de uma mesma rotina. */
  project: string;
  scenario: TestCompletePlanScenario;
  searchText: string;
}

const fold = (text: string): string => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export function scenarioRows(listings: readonly TestCompleteProjectListing[]): ScenarioRow[] {
  return listings.flatMap(({ id, routine, folder, scenarios }) => {
    const project = folder.split(/[\\/]/).filter(Boolean).pop() ?? folder;
    return scenarios.map((scenario) => ({
      key: `${id}\n${scenario.id}`,
      projectId: id,
      routine,
      project,
      scenario,
      searchText: fold([scenario.name, ...scenario.folders, scenario.unit, scenario.procedure, routine, project].join(' '))
    }));
  });
}

/** Todas as palavras da busca precisam aparecer, sem diferenciar acento nem maiúscula. `also` acrescenta texto à linha. */
export function searchScenarios(rows: readonly ScenarioRow[], query: string, also?: (row: ScenarioRow) => string): ScenarioRow[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return rows.filter((row) => {
    const text = also ? `${row.searchText} ${fold(also(row))}` : row.searchText;
    return words.every((word) => text.includes(word));
  });
}
