import { analyzeFailureCauses } from './testCompleteAnalysis';
import type { TestCompleteRun, TestCompleteScenario, TestCompleteStatus } from './testCompleteTypes';

export interface ScenarioChange {
  name: string;
  /** Área na execução mais nova. */
  areas: string[];
  before: TestCompleteStatus;
  after: TestCompleteStatus;
}

/** Nome repetido dentro da mesma área: não dá para saber qual virou qual. */
export interface AmbiguousScenario {
  name: string;
  areas: string[];
  before: TestCompleteStatus[];
  after: TestCompleteStatus[];
}

export interface TestCompleteRunComparison {
  sameResult: number;
  changed: ScenarioChange[];
  added: TestCompleteScenario[];
  removed: TestCompleteScenario[];
  ambiguous: AmbiguousScenario[];
  /** Campos que passaram a divergir, e os que deixaram de divergir, entre as duas execuções. */
  newFields: string[];
  goneFields: string[];
}

function groupBy(scenarios: readonly TestCompleteScenario[], keyOf: (s: TestCompleteScenario) => string) {
  const groups = new Map<string, TestCompleteScenario[]>();
  for (const scenario of scenarios) {
    const key = keyOf(scenario);
    const list = groups.get(key);
    if (list) list.push(scenario);
    else groups.set(key, [scenario]);
  }
  return groups;
}

const pathKey = (s: TestCompleteScenario) => JSON.stringify([...s.areas, s.name]);

/** Mais antiga primeiro, pela data gravada no log; sem data vai para o começo. */
export function sortRunsByStart(runs: readonly TestCompleteRun[]): TestCompleteRun[] {
  return [...runs].sort((a, b) => (a.startedAt ?? 0) - (b.startedAt ?? 0));
}

/** Suítes diferentes entre os logs escolhidos; com mais de uma, a comparação não faz sentido e a tela avisa. */
export function distinctSuites(runs: readonly TestCompleteRun[]): string[] {
  return [...new Set(runs.map((run) => run.suite))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

/**
 * Casa os cenários pela área e pelo nome. O que sobrar casa só pelo nome (o cenário mudou de área), desde que ele seja único
 * entre as sobras dos dois lados: um palpite errado mostraria como "passou a falhar" o que nunca mudou.
 */
export function compareRuns(previous: TestCompleteRun, current: TestCompleteRun): TestCompleteRunComparison {
  const before = groupBy(previous.scenarios, pathKey);
  const after = groupBy(current.scenarios, pathKey);
  const pairs: [TestCompleteScenario, TestCompleteScenario][] = [];
  const ambiguous: AmbiguousScenario[] = [];
  const leftBefore: TestCompleteScenario[] = [];
  const leftAfter: TestCompleteScenario[] = [];

  for (const [key, olds] of before) {
    const news = after.get(key);
    if (!news) leftBefore.push(...olds);
    else if (olds.length === 1 && news.length === 1) pairs.push([olds[0], news[0]]);
    else {
      const statuses = (list: TestCompleteScenario[]) => list.map((s) => s.status);
      ambiguous.push({ name: news[0].name, areas: news[0].areas, before: statuses(olds), after: statuses(news) });
    }
  }
  for (const [key, news] of after) if (!before.has(key)) leftAfter.push(...news);

  const oldByName = groupBy(leftBefore, (s) => s.name);
  const newByName = groupBy(leftAfter, (s) => s.name);
  const moved = new Set<TestCompleteScenario>();
  for (const [name, olds] of oldByName) {
    const news = newByName.get(name);
    if (olds.length !== 1 || news?.length !== 1) continue;
    pairs.push([olds[0], news[0]]);
    moved.add(olds[0]).add(news[0]);
  }

  const changed = pairs
    .filter(([a, b]) => a.status !== b.status)
    .map(([a, b]) => ({ name: b.name, areas: b.areas, before: a.status, after: b.status }));
  const fieldsBefore = analyzeFailureCauses(previous).fields.map((f) => f.field);
  const fieldsAfter = analyzeFailureCauses(current).fields.map((f) => f.field);
  return {
    sameResult: pairs.length - changed.length,
    changed,
    added: leftAfter.filter((s) => !moved.has(s)),
    removed: leftBefore.filter((s) => !moved.has(s)),
    ambiguous,
    newFields: fieldsAfter.filter((f) => !fieldsBefore.includes(f)),
    goneFields: fieldsBefore.filter((f) => !fieldsAfter.includes(f))
  };
}
