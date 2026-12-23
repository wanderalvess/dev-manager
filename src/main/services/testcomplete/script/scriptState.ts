import type { ChainLink } from './scriptAst';
import type { ScriptProcedure } from './scriptUnit';
import { ScriptQuery, SheetCursor, UnknownValue } from './scriptValues';
import type { ScriptValue } from './scriptValues';

export type Jump = 'exit' | 'break' | 'continue';

export interface WithTarget {
  links: ChainLink[];
  value: ScriptValue;
}

/** Execução de um procedimento. */
export class ScriptFrame {
  readonly variables = new Map<string, ScriptValue>();
  readonly withTargets: WithTarget[] = [];
  /** Condições do trecho atual. */
  readonly conditions: string[] = [];
  /** Condições do que vem depois de um `Exit`, `Break` ou `Continue` que pode não acontecer. */
  readonly pending: Record<Jump, string[]> = { exit: [], break: [], continue: [] };
  /** Linha do comando em andamento. */
  line = 0;
  /** Resultado do primeiro `Exit` incerto: o que vem depois dele não o substitui. */
  firstResult: ScriptValue | undefined;

  constructor(
    readonly procedure: ScriptProcedure,
    readonly depth: number,
    private readonly inherited: readonly string[]
  ) {}

  get allConditions(): string[] {
    return [...new Set([...this.inherited, ...this.pending.exit, ...this.pending.break, ...this.pending.continue, ...this.conditions])];
  }
}

export interface StateSnapshot {
  variables: Map<string, ScriptValue>;
  queries: string[];
  positions: number[];
}

function isSameValue(a: ScriptValue | undefined, b: ScriptValue | undefined): boolean {
  if (a === b) return true;
  if (a instanceof UnknownValue && b instanceof UnknownValue) return a.name === b.name;
  if (a instanceof ScriptQuery && b instanceof ScriptQuery) return a.sql === b.sql && a.connection === b.connection;
  return a instanceof SheetCursor && b instanceof SheetCursor && a.table === b.table && a.position === b.position;
}

export const sameVariables = (a: Map<string, ScriptValue>, b: Map<string, ScriptValue>): boolean =>
  a.size === b.size && [...a].every(([name, value]) => b.has(name) && isSameValue(value, b.get(name)));

/** Consultas e planilhas do cenário: mudam por referência, então precisam ser guardadas para testar o outro caminho. */
export class ScriptObjects {
  private readonly queries: ScriptQuery[] = [];
  private readonly sheets: SheetCursor[] = [];

  addQuery(connection: string): ScriptQuery {
    const query = new ScriptQuery(connection);
    this.queries.push(query);
    return query;
  }

  addSheet(sheet: SheetCursor): SheetCursor {
    this.sheets.push(sheet);
    return sheet;
  }

  save(frame: ScriptFrame): StateSnapshot {
    return { variables: new Map(frame.variables), queries: this.queries.map((q) => q.sql), positions: this.sheets.map((s) => s.position) };
  }

  restore(frame: ScriptFrame, state: StateSnapshot): void {
    frame.variables.clear();
    for (const [name, value] of state.variables) frame.variables.set(name, value);
    state.queries.forEach((sql, i) => (this.queries[i].sql = sql));
    state.positions.forEach((position, i) => (this.sheets[i].position = position));
  }

  isSame(a: StateSnapshot, b: StateSnapshot): boolean {
    return sameVariables(a.variables, b.variables) && this.changedQueries(a, b).length === 0 && a.positions.every((p, i) => p === (b.positions[i] ?? p));
  }

  /** Consultas que já existiam e ficaram com SQL diferente nos dois caminhos. */
  changedQueries(a: StateSnapshot, b: StateSnapshot): ScriptQuery[] {
    return this.queries.filter((_, i) => a.queries[i] !== undefined && b.queries[i] !== undefined && a.queries[i] !== b.queries[i]);
  }
}
