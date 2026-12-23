import type { ChainLink, Expression } from './scriptAst';
import type { ScriptToken } from './scriptTokens';

const KEYWORDS = new Set([
  'begin', 'end', 'if', 'then', 'else', 'while', 'do', 'for', 'to', 'downto', 'repeat', 'until', 'case', 'of', 'try', 'except',
  'finally', 'with', 'var', 'const', 'procedure', 'function', 'not', 'and', 'or', 'xor', 'div', 'mod', 'uses', 'break', 'continue',
  'raise', 'in', 'asm', 'goto'
]);
const COMPARISONS = new Set(['=', '<>', '<', '>', '<=', '>=', 'in']);
/** Código aninhado demais vira trecho não lido, em vez de estourar a pilha. */
export const MAX_NESTING = 400;

/** Junta as palavras de volta num texto legível, sem os comentários e as quebras de linha do arquivo. */
export function tokensToText(tokens: readonly ScriptToken[]): string {
  let text = '';
  tokens.forEach((token, i) => {
    const previous = tokens[i - 1];
    const opensCall = (token.raw === '(' || token.raw === '[') && previous?.kind === 'word' && !KEYWORDS.has(previous.value);
    const tight = !previous || opensCall || /^[)\],;.]$/.test(token.raw) || /^[([.@]$/.test(previous.raw);
    text += (tight ? '' : ' ') + token.raw;
  });
  return text;
}

export class ScriptSyntaxError extends Error {}

export class ExpressionParser {
  protected at = 0;
  protected nesting = 0;

  constructor(protected readonly tokens: readonly ScriptToken[]) {}

  protected get current(): ScriptToken | undefined {
    return this.tokens[this.at];
  }

  /** Valor da palavra ou símbolo atual; texto entre aspas nunca é confundido com um símbolo. */
  protected get word(): string | null {
    return this.valueAt(this.at);
  }

  protected valueAt(index: number): string | null {
    const token = this.tokens[index];
    return !token || token.kind === 'text' ? null : token.value;
  }

  protected accept(value: string): boolean {
    if (this.word !== value) return false;
    this.at++;
    return true;
  }

  protected expect(value: string): void {
    if (!this.accept(value)) throw new ScriptSyntaxError(`esperado ${value}`);
  }

  protected withText<T>(read: () => T): [T, string] {
    const start = this.at;
    const result = read();
    return [result, tokensToText(this.tokens.slice(start, this.at))];
  }

  protected rangeOrValue(): Expression {
    const left = this.sum();
    return this.accept('..') ? { type: 'binary', operator: '..', left, right: this.sum() } : left;
  }

  expression(): Expression {
    if (++this.nesting > MAX_NESTING) throw new ScriptSyntaxError('expressão aninhada demais');
    const value = this.binary(['or', 'xor'], () => this.binary(['and'], () => this.negation()));
    this.nesting--;
    return value;
  }

  private binary(operators: readonly string[], operand: () => Expression): Expression {
    let left = operand();
    while (this.word !== null && operators.includes(this.word)) {
      const operator = this.word;
      this.at++;
      left = { type: 'binary', operator, left, right: operand() };
    }
    return left;
  }

  private negation(): Expression {
    let negated = false;
    while (this.accept('not')) negated = !negated;
    const value = this.binary([...COMPARISONS], () => this.sum());
    return negated ? { type: 'not', value } : value;
  }

  private sum(): Expression {
    return this.binary(['+', '-'], () => this.binary(['*', '/', 'div', 'mod'], () => this.unary()));
  }

  private unary(): Expression {
    let negative = false;
    for (; this.word === '-' || this.word === '+' || this.word === '@'; this.at++) if (this.word === '-') negative = !negative;
    if (this.word === 'not') return this.negation();
    const value = this.primary();
    return negative ? { type: 'negative', value } : value;
  }

  private primary(): Expression {
    const token = this.current;
    if (!token) throw new ScriptSyntaxError('fim inesperado');
    if (token.kind === 'text') {
      this.at++;
      return { type: 'text', value: token.value };
    }
    if (token.kind === 'number') {
      this.at++;
      return { type: 'number', value: Number(token.value.replace('$', '0x')) };
    }
    if (this.accept('(')) {
      const inner = this.expression();
      this.expect(')');
      return inner;
    }
    if (this.accept('[')) return { type: 'list', items: this.argumentsUntil(']') };
    if (token.kind === 'word' && !KEYWORDS.has(token.value)) return this.chain();
    throw new ScriptSyntaxError(`inesperado: ${token.raw}`);
  }

  private chain(): Expression {
    const link = (): ChainLink => ({ name: this.tokens[this.at++].raw, args: null, index: null });
    const links = [link()];
    for (;;) {
      const last = links[links.length - 1];
      if (this.word === '.' && this.tokens[this.at + 1]?.kind === 'word') {
        this.at++;
        links.push(link());
      } else if (this.accept('(')) {
        const args = this.argumentsUntil(')');
        if (last.args === null) last.args = args;
        else links.push({ name: '', args, index: null });
      } else if (this.accept('[')) last.index = this.argumentsUntil(']');
      else if (!this.accept('^')) return { type: 'chain', links };
    }
  }

  protected argumentsUntil(close: string): Expression[] {
    const items: Expression[] = [];
    if (this.accept(close)) return items;
    do items.push(this.rangeOrExpression());
    while (this.accept(','));
    this.expect(close);
    return items;
  }

  private rangeOrExpression(): Expression {
    const left = this.expression();
    return this.accept('..') ? { type: 'binary', operator: '..', left, right: this.expression() } : left;
  }
}

/** Valor padrão de um parâmetro; null quando não dá para ler. */
export function parseExpression(tokens: readonly ScriptToken[]): Expression | null {
  try {
    return new ExpressionParser(tokens).expression();
  } catch {
    return null;
  }
}
