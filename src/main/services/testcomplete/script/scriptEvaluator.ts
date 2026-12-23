import type { TestCompleteTable } from '../../../../shared/testCompleteStepTypes';
import { describeScreenTarget, SCREEN_ACTIONS } from './screenTarget';
import type { ScreenTarget } from './screenTarget';
import type { ChainLink, Expression } from './scriptAst';
import type { ScriptFrame, ScriptObjects, WithTarget } from './scriptState';
import type { ScriptProcedure } from './scriptUnit';
import { applyOperator, CONVERSIONS, ScriptQuery, SheetCursor, textOf, truthOf, UnknownValue } from './scriptValues';
import type { ScriptValue } from './scriptValues';
import type { StepRecorder } from './stepRecorder';

/** O que o interpretador precisa do projeto. */
export interface ScriptLibrary {
  hasUnit(unit: string): boolean;
  /** Procedimento da unidade informada; sem ela, o primeiro com esse nome, de preferência em `near`. */
  find(name: string, options: { unit?: string; near?: string }): ScriptProcedure | null;
  openSheet(workbook: string, sheet: string): TestCompleteTable;
  relativeFile(file: string): string;
}

type Invoke = (procedure: ScriptProcedure, values: ScriptValue[], caller: ScriptFrame) => ScriptValue;

const SHEET_MEMBERS = new Set(['value', 'eof', 'next', 'first', 'name', 'columncount']);
const QUERY_MEMBERS = new Set(['sql', 'open', 'execsql', 'active', 'eof', 'recordcount']);
const SCREEN_ROOTS = new Set(['sys', 'aliases']);

const lower = (link: ChainLink): string => link.name.toLowerCase();
const actionIndex = (links: readonly ChainLink[]): number => links.findIndex((link, i) => i > 0 && SCREEN_ACTIONS.has(lower(link)));

export class ScriptEvaluator {
  title = '';
  /** Quantas vezes alguma planilha andou, para saber se um laço avançou. */
  sheetMoves = 0;
  readonly tables: TestCompleteTable[] = [];

  constructor(
    private readonly library: ScriptLibrary,
    private readonly recorder: StepRecorder,
    private readonly objects: ScriptObjects,
    private readonly invoke: Invoke
  ) {}

  evaluate(expression: Expression, frame: ScriptFrame): ScriptValue {
    switch (expression.type) {
      case 'text':
      case 'number':
        return expression.value;
      case 'list':
        return new UnknownValue('conjunto');
      case 'negative': {
        const value = this.evaluate(expression.value, frame);
        return typeof value === 'number' ? -value : new UnknownValue(`-${textOf(value)}`);
      }
      case 'not': {
        const truth = truthOf(this.evaluate(expression.value, frame));
        return truth === null ? new UnknownValue('condição') : !truth;
      }
      case 'binary':
        return this.binary(expression, frame);
      case 'chain':
        return this.chain(expression.links, frame);
    }
  }

  assign(target: Expression, value: ScriptValue, frame: ScriptFrame): void {
    if (target.type !== 'chain') return;
    const [first] = target.links;
    if (target.links.length === 1 && first.index === null) {
      const isResult = lower(first) === 'result' || (frame.procedure.isFunction && lower(first) === frame.procedure.name.toLowerCase());
      // O valor desconhecido passa a ter o nome da variável, que diz mais do que o da função que o calcula.
      const named = value instanceof UnknownValue && !isResult ? new UnknownValue(lower(first), value.screen) : value;
      frame.variables.set(isResult ? 'result' : lower(first), named);
      return;
    }
    const [base, members] = this.baseOf(target.links, frame);
    const last = lower(target.links[target.links.length - 1]);
    if (base instanceof ScriptQuery) {
      if (['sql', 'text'].includes(last) && members.length <= 2) base.sql = textOf(value);
      else if (last === 'active' && truthOf(value) === true) this.runQuery(base, frame);
    } else if (SCREEN_ROOTS.has(lower(first)) && ['text', 'wtext'].includes(last)) {
      const { target: field, dialog } = this.screenTarget(target.links.slice(0, -1), frame);
      this.recorder.action({ type: 'keys', target: field, value: textOf(value), dialog }, frame.procedure, frame.line, frame.allConditions);
    }
  }

  private binary({ operator, left, right }: Extract<Expression, { type: 'binary' }>, frame: ScriptFrame): ScriptValue {
    if (operator === 'in' && right.type === 'list') {
      const value = this.evaluate(left, frame);
      const found = right.items.map((item) => applyOperator('=', value, this.evaluate(item, frame)));
      if (found.includes(true)) return true;
      return found.every((f) => f === false) ? false : new UnknownValue('condição');
    }
    const a = this.evaluate(left, frame);
    if (!['and', 'or', 'xor'].includes(operator)) return applyOperator(operator, a, this.evaluate(right, frame));
    const first = truthOf(a);
    if (operator === 'and' && first === false) return false;
    if (operator === 'or' && first === true) return true;
    const second = truthOf(this.evaluate(right, frame));
    if (operator === 'and' && second === false) return false;
    if (operator === 'or' && second === true) return true;
    if (first === null || second === null) return new UnknownValue('condição');
    return operator === 'xor' ? first !== second : operator === 'and';
  }

  /** Objeto guardado em variável, ou o do `with` mais próximo, e o que é pedido dele. */
  private baseOf(links: ChainLink[], frame: ScriptFrame): [ScriptValue | undefined, ChainLink[]] {
    const first = lower(links[0]);
    const isCall = links.length === 1 && links[0].args !== null;
    if (frame.variables.has(first) && !isCall) return [frame.variables.get(first), links.slice(1)];
    for (const { value } of [...frame.withTargets].reverse()) {
      const members = value instanceof SheetCursor ? SHEET_MEMBERS : value instanceof ScriptQuery ? QUERY_MEMBERS : null;
      if (members?.has(first)) return [value, links];
    }
    return [undefined, links];
  }

  private chain(links: ChainLink[], frame: ScriptFrame): ScriptValue {
    const first = lower(links[0]);
    const last = links[links.length - 1];
    if (links.length === 1 && links[0].args === null) {
      if (first === 'true' || first === 'false') return first === 'true';
      if (first === 'nil' || first === 'null') return null;
    }
    const [base, members] = this.baseOf(links, frame);
    if (base !== undefined && !(base instanceof UnknownValue && actionIndex(links) > 0)) return this.member(base, members, frame, first);

    const special = this.special(links, frame);
    if (special !== undefined) return special;
    if (links.length >= 2 && this.library.hasUnit(first)) {
      const procedure = this.library.find(links[1].name, { unit: first });
      if (procedure) return this.invoke(procedure, this.valuesOf(links[1].args, frame), frame);
    }
    const action = actionIndex(links);
    if (action > 0) return this.screenAction(links, action, frame);
    const [scope] = frame.withTargets.slice(-1);
    if (links.length === 1 && scope && SCREEN_ACTIONS.has(first)) return this.screenAction([...scope.links, ...links], scope.links.length, frame);
    if (links.length === 1) {
      const procedure = this.library.find(links[0].name, { near: frame.procedure.unit });
      if (procedure) return this.invoke(procedure, this.valuesOf(links[0].args, frame), frame);
      // Texto de SQL ainda vazio, que o script vai montando aos pedaços.
      if (links[0].args === null && first.includes('sql')) return '';
    }
    return new UnknownValue(last.name || links[0].name, SCREEN_ROOTS.has(first) ? this.screenTarget(links, frame) : null);
  }

  /** Funções da biblioteca dos projetos e do próprio TestComplete que o Hub conhece; undefined quando não é uma delas. */
  private special(links: ChainLink[], frame: ScriptFrame): ScriptValue | undefined {
    const first = lower(links[0]);
    const { args } = links[links.length - 1];
    const name = lower(links[links.length - 1]);
    if ((name === 'abrirplanilha' || name === 'exceldriver') && args?.length) return this.openSheet(args, frame);
    if (name === 'fecharplanilha' || name === 'closedriver' || name === 'delay') return null;
    if (name === 'exibircenarioemexecucao') {
      if (args?.length) this.title = textOf(this.evaluate(args[0], frame));
      return null;
    }
    if (name.startsWith('conexaobanco')) return this.objects.addQuery(args?.length ? textOf(this.evaluate(args[0], frame)) : '?');
    if (first === 'log' && links.length >= 2) {
      if (['message', 'event'].includes(lower(links[1])) && links[1].args?.length) {
        const text = textOf(this.evaluate(links[1].args[0], frame));
        this.recorder.action({ type: 'message', text }, frame.procedure, frame.line, frame.allConditions);
      }
      return null;
    }
    if (args?.length && (first === 'aqconvert' || (links.length === 1 && CONVERSIONS.has(name)))) {
      const value = this.evaluate(args[0], frame);
      return CONVERSIONS.get(name)?.(value) ?? value;
    }
    if (first === 'aqobject' && args?.length) {
      if (name === 'checkproperty') return this.propertyCheck(args[0], args[1], args[3], frame);
      if (name === 'compareproperty') return this.propertyCheck(args[0], null, args[2], frame);
    }
    return undefined;
  }

  /** `property` null: a propriedade é o último nome do próprio objeto, como em `CompareProperty(campo.Text, …)`. */
  private propertyCheck(object: Expression, property: Expression | null, expected: Expression | undefined, frame: ScriptFrame): ScriptValue {
    const links = object.type === 'chain' ? object.links : [];
    const { target } = this.screenTarget(property ? links : links.slice(0, -1), frame);
    this.recorder.action(
      {
        type: 'check',
        target,
        property: property ? textOf(this.evaluate(property, frame)) : (links[links.length - 1]?.name ?? ''),
        value: expected ? textOf(this.evaluate(expected, frame)) : ''
      },
      frame.procedure, frame.line, frame.allConditions
    );
    return true;
  }

  private openSheet(args: Expression[], frame: ScriptFrame): SheetCursor {
    const [workbook, sheet = ''] = this.valuesOf(args, frame).map(textOf);
    const table = this.library.openSheet(workbook, sheet);
    if (!this.tables.some((t) => t.file === table.file && t.sheet === table.sheet)) this.tables.push(table);
    if (table.problem) this.recorder.notice('sheet', `${table.file} / ${table.sheet}: ${table.problem}`, frame.procedure, frame.line);
    return this.objects.addSheet(new SheetCursor(table));
  }

  private member(base: ScriptValue, members: ChainLink[], frame: ScriptFrame, baseName: string): ScriptValue {
    if (members.length === 0) return base;
    const [member, inner] = members;
    const name = lower(member);
    if (base instanceof SheetCursor) return this.sheetMember(base, member, frame);
    if (!(base instanceof ScriptQuery)) return new UnknownValue(`${baseName}.${member.name}`, this.innerScreen(base, members, frame));
    if (name === 'sql') {
      const command = inner ? lower(inner) : 'text';
      if (command === 'add' && inner.args?.length) base.sql += `\n${textOf(this.evaluate(inner.args[0], frame))}`;
      else if (command === 'clear') base.sql = '';
      return command === 'text' ? base.sql : null;
    }
    if (['open', 'execsql', 'active'].includes(name)) {
      this.runQuery(base, frame);
      return null;
    }
    // Sem banco, a consulta é tratada como sem linhas: os laços sobre o resultado não rodam.
    return name === 'eof' ? true : new UnknownValue(`${baseName}.${member.name}`);
  }

  private sheetMember(sheet: SheetCursor, member: ChainLink, frame: ScriptFrame): ScriptValue {
    switch (lower(member)) {
      case 'value': {
        const [column] = member.index ?? member.args ?? [];
        const name = column ? this.evaluate(column, frame) : null;
        return typeof name === 'string' ? sheet.value(name) : new UnknownValue(`${sheet.table.sheet}.coluna`);
      }
      case 'eof':
        return sheet.atEnd;
      case 'next':
        sheet.position++;
        this.sheetMoves++;
        return null;
      case 'first':
        sheet.position = 0;
        return null;
      case 'name':
        return sheet.table.sheet;
      case 'columncount':
        return sheet.table.columns.length;
      default:
        return new UnknownValue(member.name);
    }
  }

  private runQuery(query: ScriptQuery, frame: ScriptFrame): void {
    this.recorder.query(query, frame.procedure, frame.line, frame.allConditions);
  }

  private screenAction(links: ChainLink[], at: number, frame: ScriptFrame): ScriptValue {
    const name = lower(links[at]);
    const [argument] = links[at].args ?? [];
    const value = argument ? textOf(this.evaluate(argument, frame)) : '';
    const { target, dialog, button } = this.screenTarget(links.slice(0, at), frame);
    const place = [frame.procedure, frame.line, frame.allConditions] as const;
    if (name === 'keys' || name === 'settext') this.recorder.action({ type: 'keys', target, value, dialog }, ...place);
    else if ((name === 'clickitem' || name === 'selectitem') && argument) this.recorder.action({ type: 'select', target, value }, ...place);
    else {
      const gesture = name.startsWith('dbl') ? 'double' : name === 'clickr' ? 'right' : 'single';
      this.recorder.action({ type: 'click', target, gesture, dialog, button }, ...place);
    }
    return null;
  }

  private screenTarget(links: ChainLink[], frame: ScriptFrame): ScreenTarget {
    const base = links.length > 0 ? frame.variables.get(lower(links[0])) : undefined;
    if (base instanceof UnknownValue && base.screen) return this.innerScreen(base, links.slice(1), frame) ?? base.screen;
    return describeScreenTarget(links, (expression) => {
      const value = this.evaluate(expression, frame);
      return typeof value === 'string' ? value : null;
    });
  }

  /** Parte de um objeto da tela que já está guardado: `janela.edtCodigo`. */
  private innerScreen(base: ScriptValue, members: ChainLink[], frame: ScriptFrame): ScreenTarget | null {
    if (!(base instanceof UnknownValue) || !base.screen) return null;
    const inner = this.screenTarget(members, frame);
    return {
      target: inner.target || base.screen.target,
      dialog: inner.dialog ?? base.screen.dialog,
      button: inner.button ?? (inner.target ? null : base.screen.button)
    };
  }

  private valuesOf(args: Expression[] | null, frame: ScriptFrame): ScriptValue[] {
    return (args ?? []).map((arg) => this.evaluate(arg, frame));
  }

  withTarget(expression: Expression, frame: ScriptFrame): WithTarget {
    return { links: expression.type === 'chain' ? expression.links : [], value: this.evaluate(expression, frame) };
  }
}
