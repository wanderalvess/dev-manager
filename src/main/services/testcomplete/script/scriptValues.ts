import type { TestCompleteTable } from '../../../../shared/testCompleteStepTypes';
import { hasUnknown, markUnknown } from '../../../../shared/testCompleteUnknown';
import type { ScreenTarget } from './screenTarget';

/** Valor que só existe quando a automação roda. */
export class UnknownValue {
  constructor(
    readonly name: string,
    /** Objeto da tela guardado numa variável ou recebido como parâmetro. */
    readonly screen: ScreenTarget | null = null
  ) {}
}

/** Aba aberta pelo script, com a linha em que ele está. */
export class SheetCursor {
  position = 0;

  constructor(readonly table: TestCompleteTable) {}

  get atEnd(): ScriptValue {
    return this.table.problem ? new UnknownValue(`${this.table.sheet}.eof`) : this.position >= this.table.rows.length;
  }

  value(column: string): ScriptValue {
    const wanted = column.toLowerCase();
    const index = this.table.columns.map((c) => c.toLowerCase()).lastIndexOf(wanted);
    if (this.table.problem || index < 0) return new UnknownValue(`${this.table.sheet}.${column}`);
    return this.table.rows[this.position]?.[index] ?? '';
  }
}

export class ScriptQuery {
  sql = '';
  /** Condições que mudariam o texto do SQL: valeu o primeiro caminho. */
  assumed: string[] = [];

  constructor(readonly connection: string) {}
}

export type ScriptValue = string | number | boolean | null | UnknownValue | SheetCursor | ScriptQuery;

/** Número como o Windows em português mostra: `10,5`. */
export const formatScriptNumber = (value: number): string => String(value).replace('.', ',');

export function textOf(value: ScriptValue): string {
  if (value === null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return formatScriptNumber(value);
  if (typeof value === 'boolean') return String(value);
  if (value instanceof UnknownValue) return markUnknown(value.name);
  if (value instanceof SheetCursor) return `${value.table.file} / ${value.table.sheet}`;
  return value.sql;
}

export function toNumber(value: ScriptValue): number | null {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string' || !/^\s*[+-]?\d+([.,]\d+)?\s*$/.test(value)) return null;
  return Number(value.replace(',', '.'));
}

/** null quando só dá para saber na hora. */
export function truthOf(value: ScriptValue): boolean | null {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value !== 'string') return null;
  const text = value.trim().toLowerCase();
  if (['true', 'sim', 's'].includes(text)) return true;
  return ['false', 'nao', 'não', 'n', ''].includes(text) ? false : null;
}

function compare(operator: string, left: ScriptValue, right: ScriptValue): ScriptValue {
  let a = left;
  let b = right;
  if (typeof a === 'number' && typeof b === 'string') b = toNumber(b);
  if (typeof b === 'number' && typeof a === 'string') a = toNumber(a);
  if (typeof a === 'string') a = a.toLowerCase();
  if (typeof b === 'string') b = b.toLowerCase();
  const simple = ['string', 'number', 'boolean'];
  // Texto com um valor desconhecido dentro também não pode ser comparado.
  const known = (v: ScriptValue) => simple.includes(typeof v) && !(typeof v === 'string' && hasUnknown(v));
  if (typeof a !== typeof b || !known(a) || !known(b)) return new UnknownValue('comparação');
  switch (operator) {
    case '=':
      return a === b;
    case '<>':
      return a !== b;
    case '<':
      return a! < b!;
    case '>':
      return a! > b!;
    case '<=':
      return a! <= b!;
    default:
      return a! >= b!;
  }
}

function calculate(operator: string, a: number, b: number): number | null {
  if (operator === '+') return a + b;
  if (operator === '-') return a - b;
  if (operator === '*') return a * b;
  if (b === 0) return null;
  if (operator === '/') return a / b;
  return operator === 'div' ? Math.trunc(a / b) : a % b;
}

/** Operações de conta, texto e comparação. `and` e `or` ficam no interpretador, que pode nem avaliar o lado direito. */
export function applyOperator(operator: string, left: ScriptValue, right: ScriptValue): ScriptValue {
  if (['=', '<>', '<', '>', '<=', '>='].includes(operator)) return compare(operator, left, right);
  if (operator === '+' && (typeof left === 'string' || typeof right === 'string')) return textOf(left) + textOf(right);
  if (typeof left === 'number' && typeof right === 'number') {
    const result = calculate(operator, left, right);
    if (result !== null) return result;
  }
  return new UnknownValue(`${textOf(left)}${operator}${textOf(right)}`);
}

const applyText = (change: (text: string) => string) => (value: ScriptValue) => (typeof value === 'string' ? change(value) : value);
const asText = (value: ScriptValue): ScriptValue => (value instanceof UnknownValue ? value : textOf(value));
const asNumber = (value: ScriptValue): ScriptValue => toNumber(value) ?? value;
const unchanged = (value: ScriptValue): ScriptValue => value;

/** Funções de conversão do DelphiScript e do `aqConvert`. O valor importa; o tipo, quase nunca. */
export const CONVERSIONS: ReadonlyMap<string, (value: ScriptValue) => ScriptValue> = new Map([
  ...['inttostr', 'floattostr', 'vartostr', 'inttostring', 'floattostring', 'vartostring'].map((name) => [name, asText] as const),
  ...['strtoint', 'strtointdef', 'strtofloat'].map((name) => [name, asNumber] as const),
  ...['strtodate', 'datetostr'].map((name) => [name, unchanged] as const),
  ['trim', applyText((text) => text.trim())],
  ['uppercase', applyText((text) => text.toUpperCase())],
  ['lowercase', applyText((text) => text.toLowerCase())],
  ['quotedstr', (value) => `'${textOf(value).replace(/'/g, "''")}'`]
]);
