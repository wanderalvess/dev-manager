import type {
  TestCompleteStep, TestCompleteStepAction, TestCompleteStepKind, TestCompleteStepNotice, TestCompleteTable
} from '../../../../shared/testCompleteStepTypes';
import { changesData, normalizeScriptSql, previewSelect } from '../../../../shared/testCompleteSql';
import { hasUnknown } from '../../../../shared/testCompleteUnknown';
import type { ScriptProcedure } from './scriptUnit';
import type { ScriptQuery } from './scriptValues';

export type DraftStep = Omit<TestCompleteStep, 'number' | 'part'>;
type ActionDetail<T = TestCompleteStepAction> = T extends unknown ? Omit<T, 'conditions' | 'procedure'> : never;

const MAX_MESSAGE = 160;

/** Mensagem do log que ajuda quem lê. Separadores, SQL, caminhos e textos pela metade não ajudam. */
function isUsefulMessage(text: string): boolean {
  if (text.length < 4 || text.length > MAX_MESSAGE || hasUnknown(text)) return false;
  if (/^[=\-_*#. ]+$/.test(text) || /^(true|false)$/i.test(text)) return false;
  return !/^(comando sql|consulta sql|select |update |delete |insert |<)/i.test(text) && !/\.xls|ddt\\|caminho/i.test(text);
}

/** Guarda os passos na ordem em que o script os executa. */
export class StepRecorder {
  readonly steps: DraftStep[] = [];
  readonly looseNotices: TestCompleteStepNotice[] = [];
  /** Total de ações e consultas, para saber se um trecho fez alguma coisa. */
  recorded = 0;
  private current: DraftStep | null = null;
  /** Passo criado para ações escritas direto no cenário, fora de um procedimento. */
  private direct: DraftStep | null = null;

  constructor(private readonly relativeFile: (file: string) => string) {}

  get isOpen(): boolean {
    return this.current !== null;
  }

  begin(procedure: ScriptProcedure, kind: TestCompleteStepKind, args: DraftStep['args'], expected: TestCompleteTable[]): void {
    this.direct = null;
    this.current = this.add(procedure, kind, procedure.line, args, expected);
  }

  end(): void {
    this.current = null;
  }

  action(detail: ActionDetail, procedure: ScriptProcedure, line: number, conditions: string[]): void {
    if (detail.type === 'message') {
      const step = this.current ?? this.direct;
      const text = detail.text.trim();
      if (!step || !isUsefulMessage(text) || step.actions.some((a) => a.type === 'message' && a.text === text)) return;
      step.actions.push({ type: 'message', text, conditions, procedure: procedure.name });
      return;
    }
    this.recorded++;
    this.stepFor(procedure, 'screen', line).actions.push({ ...detail, conditions, procedure: procedure.name } as TestCompleteStepAction);
  }

  query(query: ScriptQuery, procedure: ScriptProcedure, line: number, conditions: string[]): void {
    const sql = normalizeScriptSql(query.sql);
    if (!sql) return;
    const changes = changesData(sql);
    // Consulta que uma função usa por dentro de outro passo não é da pessoa. Se o próprio cenário chama a função, como a
    // que descobre o número do caixa, a consulta é o jeito de achar o valor que a página pede.
    const isStep = this.current?.procedure === procedure.name && this.current.unit === procedure.unit;
    if (procedure.isFunction && !changes && !isStep) return;
    this.recorded++;
    const step = this.stepFor(procedure, 'database', line);
    if (step.queries.some((q) => q.sql === sql && q.connection === query.connection)) return;
    step.queries.push({
      connection: query.connection,
      sql,
      changesData: changes,
      previewSql: changes ? previewSelect(sql) : null,
      conditions: [...new Set([...conditions, ...query.assumed])],
      procedure: procedure.name
    });
  }

  notice(kind: TestCompleteStepNotice['kind'], text: string, procedure: ScriptProcedure, line: number): void {
    const list = (this.current ?? this.direct)?.notices ?? this.looseNotices;
    const file = this.relativeFile(procedure.file);
    if (list.some((n) => n.kind === kind && n.line === line && n.file === file && n.text === text)) return;
    list.push({ kind, text, file, line });
  }

  private stepFor(procedure: ScriptProcedure, kind: 'screen' | 'database', line: number): DraftStep {
    if (this.current) return this.current;
    if (this.direct?.kind !== kind) this.direct = this.add(procedure, kind, line, [], []);
    return this.direct;
  }

  private add(
    procedure: ScriptProcedure, kind: TestCompleteStepKind, line: number, args: DraftStep['args'], expected: TestCompleteTable[]
  ): DraftStep {
    const step: DraftStep = {
      kind, unit: procedure.unit, procedure: procedure.name, file: this.relativeFile(procedure.file), line, args,
      actions: [], queries: [], expected, notices: []
    };
    this.steps.push(step);
    return step;
  }
}
