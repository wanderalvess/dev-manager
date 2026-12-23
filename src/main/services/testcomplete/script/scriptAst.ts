// Subconjunto do DelphiScript que os projetos do TestComplete usam. O Hub só lê: nada daqui é executado como código.

/** Um elo de `Objeto.Metodo(args)[indice]`. */
export interface ChainLink {
  name: string;
  args: Expression[] | null;
  index: Expression[] | null;
}

export type Expression =
  | { type: 'text'; value: string }
  | { type: 'number'; value: number }
  | { type: 'list'; items: Expression[] }
  | { type: 'negative'; value: Expression }
  | { type: 'not'; value: Expression }
  | { type: 'binary'; operator: string; left: Expression; right: Expression }
  | { type: 'chain'; links: ChainLink[] };

export interface CaseBranch {
  values: Expression[];
  body: Statement;
}

export type Statement =
  | { type: 'empty' }
  | { type: 'block'; body: Statement[] }
  | { type: 'call'; expression: Expression; line: number }
  | { type: 'assign'; target: Expression; value: Expression; line: number }
  | { type: 'if'; condition: Expression; conditionText: string; then: Statement; otherwise: Statement | null; line: number }
  | { type: 'while'; condition: Expression; conditionText: string; body: Statement; line: number }
  | { type: 'repeat'; body: Statement[]; until: Expression; untilText: string; line: number }
  | { type: 'for'; variable: string; from: Expression; to: Expression; down: boolean; body: Statement; line: number }
  | { type: 'case'; selector: Expression; selectorText: string; branches: CaseBranch[]; otherwise: Statement | null; line: number }
  | { type: 'with'; target: Expression; body: Statement }
  /** O que está em `except` só roda quando dá erro; por isso só a posição fica guardada. */
  | { type: 'try'; body: Statement[]; always: Statement[] }
  | { type: 'jump'; kind: 'exit' | 'break' | 'continue' }
  /** Trecho que o Hub não sabe ler: aparece para a pessoa em vez de sumir. */
  | { type: 'unread'; line: number; text: string };
