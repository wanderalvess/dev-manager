import type { TestCompleteScenarioSteps, TestCompleteStepKind, TestCompleteStepNotice } from '../../../../shared/testCompleteStepTypes';
import { showUnknowns } from '../../../../shared/testCompleteUnknown';
import { parseExpression } from './expressionParser';
import { finishSteps } from './scenarioSteps';
import type { Expression, Statement } from './scriptAst';
import { ScriptEvaluator } from './scriptEvaluator';
import type { ScriptLibrary } from './scriptEvaluator';
import { sameVariables, ScriptFrame, ScriptObjects } from './scriptState';
import type { Jump } from './scriptState';
import { isDatabaseUnit } from './scriptUnit';
import type { ScriptProcedure } from './scriptUnit';
import { applyOperator, SheetCursor, textOf, truthOf, UnknownValue } from './scriptValues';
import type { ScriptValue } from './scriptValues';
import { StepRecorder } from './stepRecorder';

const MAX_DEPTH = 9;
const MAX_CALLS = 20_000;
const MAX_COMMANDS = 300_000;
const MAX_TURNS = 300;

type Run = () => Jump | null;
type LoopStatement = { line: number; text: string; counted?: boolean };

/** `not X` vira `X`; o resto fica entre parênteses. */
const negate = (condition: string): string => /^not ([\w.]+(?:\([^()]*\))?)$/i.exec(condition)?.[1] ?? `não (${condition})`;

function stepKind(procedure: ScriptProcedure): TestCompleteStepKind {
  if (!isDatabaseUnit(procedure.unit)) return 'screen';
  return /^validar/i.test(procedure.name) ? 'check' : 'database';
}

/**
 * Segue o script de um cenário sem executar nada: cada chamada feita por ele vira um passo. O que só dá para saber na hora
 * fica marcado, e os dois lados de uma condição incerta aparecem com ela.
 */
class ScenarioReader {
  private readonly objects = new ScriptObjects();
  private readonly recorder: StepRecorder;
  private readonly evaluator: ScriptEvaluator;
  private calls = 0;
  private commands = 0;

  constructor(library: ScriptLibrary) {
    this.recorder = new StepRecorder((file) => library.relativeFile(file));
    this.evaluator = new ScriptEvaluator(library, this.recorder, this.objects, (p, values, caller) => this.call(p, values, caller));
  }

  read(scenario: ScriptProcedure): TestCompleteScenarioSteps {
    this.runAll(scenario.body(), new ScriptFrame(scenario, 0, []));
    return {
      title: showUnknowns(this.evaluator.title),
      steps: finishSteps(this.recorder.steps),
      tables: this.evaluator.tables,
      notices: this.recorder.looseNotices
    };
  }

  private note(kind: TestCompleteStepNotice['kind'], text: string, frame: ScriptFrame, line: number): void {
    this.recorder.notice(kind, showUnknowns(text), frame.procedure, line);
  }

  private runAll(statements: readonly Statement[], frame: ScriptFrame): Jump | null {
    for (const statement of statements) {
      const jump = this.run(statement, frame);
      if (jump) return jump;
    }
    return null;
  }

  private run(statement: Statement, frame: ScriptFrame): Jump | null {
    if (++this.commands > MAX_COMMANDS) {
      if (this.commands === MAX_COMMANDS + 1) this.note('limit', 'cenário longo demais', frame, frame.line);
      return 'exit';
    }
    switch (statement.type) {
      case 'empty':
        return null;
      case 'block':
        return this.runAll(statement.body, frame);
      case 'call':
        frame.line = statement.line;
        this.evaluator.evaluate(statement.expression, frame);
        return null;
      case 'assign':
        frame.line = statement.line;
        this.evaluator.assign(statement.target, this.evaluator.evaluate(statement.value, frame), frame);
        return null;
      case 'if': {
        frame.line = statement.line;
        const truth = truthOf(this.evaluator.evaluate(statement.condition, frame));
        const then: Run = () => this.run(statement.then, frame);
        const otherwise: Run = () => (statement.otherwise ? this.run(statement.otherwise, frame) : null);
        if (truth !== null) return truth ? then() : otherwise();
        return this.fork(frame, statement.line, statement.conditionText, then, negate(statement.conditionText), otherwise);
      }
      case 'while':
        return this.loop(frame, { line: statement.line, text: statement.conditionText }, statement.body, () =>
          truthOf(this.evaluator.evaluate(statement.condition, frame))
        );
      case 'repeat':
        return this.repeatLoop(statement, frame);
      case 'for':
        return this.forLoop(statement, frame);
      case 'case':
        return this.caseOf(statement, frame);
      case 'with': {
        frame.withTargets.push(this.evaluator.withTarget(statement.target, frame));
        const jump = this.run(statement.body, frame);
        frame.withTargets.pop();
        return jump;
      }
      case 'try': {
        const jump = this.runAll(statement.body, frame);
        return this.runAll(statement.always, frame) ?? jump;
      }
      case 'jump':
        return statement.kind;
      case 'unread':
        this.note('unread', statement.text, frame, statement.line);
        return null;
    }
  }

  /**
   * Condição que só se resolve na hora: segue os dois caminhos, cada um com a sua condição. Para o que vem depois valem
   * os valores do primeiro, a não ser que ele saia do trecho com `Exit`, `Break` ou `Continue`.
   */
  private fork(frame: ScriptFrame, line: number, condition: string, first: Run, opposite: string | null, second: Run): Jump | null {
    const before = this.objects.save(frame);
    const firstJump = this.under(frame, condition, first);
    const afterFirst = this.objects.save(frame);
    this.objects.restore(frame, before);
    const secondJump = this.under(frame, opposite, second);
    const afterSecond = this.objects.save(frame);
    if (firstJump === null && secondJump === null && !this.objects.isSame(afterFirst, afterSecond)) {
      this.note('assumed', condition, frame, line);
      for (const query of this.objects.changedQueries(afterFirst, afterSecond)) query.assumed.push(condition);
    }
    if (firstJump !== null && secondJump === null) {
      if (firstJump === 'exit') frame.firstResult ??= afterFirst.variables.get('result');
      frame.pending[firstJump].push(opposite ?? negate(condition));
      return null;
    }
    this.objects.restore(frame, afterFirst);
    if (firstJump === null && secondJump !== null) frame.pending[secondJump].push(condition);
    return firstJump !== null && secondJump !== null ? firstJump : null;
  }

  private under(frame: ScriptFrame, condition: string | null, run: Run): Jump | null {
    if (condition === null) return run();
    frame.conditions.push(condition);
    const jump = run();
    frame.conditions.pop();
    return jump;
  }

  /** `test` diz se há mais uma volta; null quando só dá para saber na hora. */
  private loop(frame: ScriptFrame, info: LoopStatement, body: Statement, test: (turn: number) => boolean | null): Jump | null {
    const breaks = frame.pending.break.length;
    let recorded = this.recorder.recorded;
    let stalled = false;
    let result: Jump | null = null;
    const noteRepeat = () => {
      if (this.recorder.recorded > recorded) this.note('repeated', info.text, frame, info.line);
    };
    for (let turn = 1; result === null; turn++) {
      const more = test(turn);
      if (more === false) break;
      if (more === null || stalled || turn > MAX_TURNS) {
        if (more === null) {
          recorded = this.recorder.recorded;
          result = this.fork(frame, info.line, info.text, () => this.turn(frame, body, true), null, () => null);
        }
        if (turn > MAX_TURNS) this.note('limit', `mais de ${MAX_TURNS} repetições: ${info.text}`, frame, info.line);
        else noteRepeat();
        break;
      }
      recorded = this.recorder.recorded;
      const moves = this.evaluator.sheetMoves;
      const variables = new Map(frame.variables);
      const pendingBreaks = frame.pending.break.length;
      const jump = this.turn(frame, body, false);
      if (jump === 'break') break;
      result = jump;
      const mayStop = frame.pending.break.length > pendingBreaks;
      stalled = this.evaluator.sheetMoves === moves && (mayStop || (!info.counted && sameVariables(variables, frame.variables)));
    }
    frame.pending.break.length = breaks;
    return result;
  }

  /** Uma volta do laço. `Continue` termina aqui; `Break` só interessa a quem repete. */
  private turn(frame: ScriptFrame, body: Statement, single: boolean): Jump | null {
    const continues = frame.pending.continue.length;
    const jump = this.run(body, frame);
    frame.pending.continue.length = continues;
    return jump === 'continue' || (single && jump === 'break') ? null : jump;
  }

  private repeatLoop(statement: Extract<Statement, { type: 'repeat' }>, frame: ScriptFrame): Jump | null {
    const info = { line: statement.line, text: `até ${statement.untilText}` };
    let done = 0;
    return this.loop(frame, info, { type: 'block', body: statement.body }, (turn) => {
      if (turn === 1) {
        done = this.recorder.recorded;
        return true;
      }
      const finished = truthOf(this.evaluator.evaluate(statement.until, frame));
      if (finished === null && this.recorder.recorded > done) this.note('repeated', info.text, frame, info.line);
      done = this.recorder.recorded;
      return finished === false;
    });
  }

  private forLoop(statement: Extract<Statement, { type: 'for' }>, frame: ScriptFrame): Jump | null {
    const from = this.evaluator.evaluate(statement.from, frame);
    const to = this.evaluator.evaluate(statement.to, frame);
    const info = { line: statement.line, text: `${statement.variable} de ${textOf(from)} a ${textOf(to)}`, counted: true };
    if (typeof from !== 'number' || typeof to !== 'number') {
      const recorded = this.recorder.recorded;
      frame.variables.set(statement.variable, new UnknownValue(statement.variable));
      const jump = this.turn(frame, statement.body, true);
      if (this.recorder.recorded > recorded) this.note('repeated', info.text, frame, info.line);
      return jump;
    }
    return this.loop(frame, info, statement.body, (turn) => {
      const value = statement.down ? from - turn + 1 : from + turn - 1;
      if (statement.down ? value < to : value > to) return false;
      frame.variables.set(statement.variable, value);
      return true;
    });
  }

  private caseOf(statement: Extract<Statement, { type: 'case' }>, frame: ScriptFrame): Jump | null {
    frame.line = statement.line;
    const selector = this.evaluator.evaluate(statement.selector, frame);
    let uncertain = false;
    const attempt = (at: number): Jump | null => {
      const branch = statement.branches[at];
      if (!branch) {
        const { otherwise } = statement;
        if (!otherwise) return null;
        return this.under(frame, uncertain ? `nenhuma das opções de ${statement.selectorText}` : null, () => this.run(otherwise, frame));
      }
      const matches = branch.values.map((value) => this.matchesCase(selector, value, frame));
      if (matches.includes(true)) return this.run(branch.body, frame);
      if (!matches.includes(null)) return attempt(at + 1);
      uncertain = true;
      const options = branch.values.map((value) => this.caseText(value, frame)).join(' ou ');
      const condition = `${statement.selectorText} = ${options}`;
      return this.fork(frame, statement.line, condition, () => this.run(branch.body, frame), null, () => attempt(at + 1));
    };
    return attempt(0);
  }

  private caseText(value: Expression, frame: ScriptFrame): string {
    if (value.type === 'binary' && value.operator === '..') return `${this.caseText(value.left, frame)} a ${this.caseText(value.right, frame)}`;
    return showUnknowns(textOf(this.evaluator.evaluate(value, frame)));
  }

  private matchesCase(selector: ScriptValue, value: Expression, frame: ScriptFrame): boolean | null {
    if (value.type === 'binary' && value.operator === '..') {
      const low = truthOf(applyOperator('>=', selector, this.evaluator.evaluate(value.left, frame)));
      const high = truthOf(applyOperator('<=', selector, this.evaluator.evaluate(value.right, frame)));
      if (low === false || high === false) return false;
      return low === null || high === null ? null : true;
    }
    return truthOf(applyOperator('=', selector, this.evaluator.evaluate(value, frame)));
  }

  private call(procedure: ScriptProcedure, values: ScriptValue[], caller: ScriptFrame): ScriptValue {
    if (caller.depth >= MAX_DEPTH || ++this.calls > MAX_CALLS) {
      this.note('limit', `chamada não seguida: ${procedure.unit}.${procedure.name}`, caller, caller.line);
      return new UnknownValue(procedure.name);
    }
    const frame = new ScriptFrame(procedure, caller.depth + 1, caller.allConditions);
    procedure.parameters.forEach(({ name, fallback }, i) => {
      const standard = i >= values.length && fallback ? parseExpression(fallback) : null;
      frame.variables.set(name, i < values.length ? values[i] : standard ? this.evaluator.evaluate(standard, frame) : new UnknownValue(name));
    });
    const isStep = caller.depth === 0;
    if (isStep) this.beginStep(procedure, values, frame);
    this.runAll(procedure.body(), frame);
    if (isStep) this.recorder.end();
    if (!procedure.isFunction) return null;
    const result = frame.firstResult ?? frame.variables.get('result') ?? null;
    // O nome da função diz mais do que o do campo ou do objeto de onde ela tirou o valor.
    if (result === null || result instanceof UnknownValue) return new UnknownValue(procedure.name, result?.screen);
    return result;
  }

  private beginStep(procedure: ScriptProcedure, values: ScriptValue[], frame: ScriptFrame): void {
    const kind = stepKind(procedure);
    const expected = kind === 'check' ? values.filter((v): v is SheetCursor => v instanceof SheetCursor).map((v) => v.table) : [];
    const args = procedure.parameters.flatMap(({ name }) => {
      const value = frame.variables.get(name) ?? null;
      const text = value instanceof SheetCursor ? '' : textOf(value);
      return text === '' ? [] : [{ name, value: text }];
    });
    this.recorder.begin(procedure, kind, args, expected);
  }
}

export const readScenarioSteps = (scenario: ScriptProcedure, library: ScriptLibrary): TestCompleteScenarioSteps =>
  new ScenarioReader(library).read(scenario);
