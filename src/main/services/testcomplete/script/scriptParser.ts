import { ExpressionParser, MAX_NESTING, ScriptSyntaxError, tokensToText } from './expressionParser';
import type { CaseBranch, Statement } from './scriptAst';
import type { ScriptToken } from './scriptTokens';

/** Palavras que abrem um bloco fechado por `end`. */
export const BLOCK_OPENERS = new Set(['begin', 'try', 'case', 'asm', 'record']);
const LIST_ENDS = new Set(['end', 'until', 'except', 'finally', 'else']);
const MAX_UNREAD_TEXT = 160;

class ScriptParser extends ExpressionParser {
  parseBody(): Statement[] {
    const body: Statement[] = [];
    while (this.current) {
      body.push(...this.statements());
      // Fechamento sobrando: o resto do procedimento ainda vale.
      if (this.current) this.at++;
    }
    return body;
  }

  /** Comandos até a palavra que fecha a lista, que fica para quem chamou. */
  private statements(): Statement[] {
    const statements: Statement[] = [];
    while (this.current && !LIST_ENDS.has(this.word ?? '')) {
      if (!this.accept(';')) statements.push(this.statementOrUnread());
    }
    return statements;
  }

  private statementOrUnread(): Statement {
    const start = this.at;
    const nesting = this.nesting++;
    try {
      if (nesting > MAX_NESTING) throw new ScriptSyntaxError('comando aninhado demais');
      const statement = this.statement();
      if (this.current && this.word !== ';' && !LIST_ENDS.has(this.word ?? '')) {
        throw new ScriptSyntaxError('sobra depois do comando');
      }
      return statement;
    } catch (error) {
      if (!(error instanceof ScriptSyntaxError)) throw error;
      this.at = start;
      this.skipStatement();
      const text = tokensToText(this.tokens.slice(start, this.at));
      return {
        type: 'unread',
        line: this.tokens[start].line,
        text: text.length > MAX_UNREAD_TEXT ? `${text.slice(0, MAX_UNREAD_TEXT)}…` : text
      };
    } finally {
      this.nesting = nesting;
    }
  }

  /** Pula até o `;` do mesmo nível, ou até o `end` de quem contém o comando. */
  private skipStatement(): void {
    let depth = 0;
    do {
      const word = this.word;
      if (word !== null && BLOCK_OPENERS.has(word)) depth++;
      else if (word === 'end') depth--;
      this.at++;
    } while (this.current && !(depth <= 0 && (this.word === ';' || this.word === 'end')));
  }

  private statement(): Statement {
    const line = this.current?.line ?? 0;
    const word = this.word;
    switch (word) {
      case 'begin': {
        this.at++;
        const body = this.statements();
        this.expect('end');
        return { type: 'block', body };
      }
      case 'if':
        return this.ifStatement(line);
      case 'while': {
        this.at++;
        const [condition, conditionText] = this.withText(() => this.expression());
        this.expect('do');
        return { type: 'while', condition, conditionText, body: this.nested(), line };
      }
      case 'for':
        return this.forStatement(line);
      case 'repeat': {
        this.at++;
        const body = this.statements();
        this.expect('until');
        const [until, untilText] = this.withText(() => this.expression());
        return { type: 'repeat', body, until, untilText, line };
      }
      case 'try':
        return this.tryStatement();
      case 'case':
        return this.caseStatement(line);
      case 'with': {
        this.at++;
        const target = this.expression();
        this.expect('do');
        return { type: 'with', target, body: this.nested() };
      }
      case 'exit':
      case 'break':
      case 'continue':
        this.at++;
        if (this.accept('(')) this.argumentsUntil(')');
        return { type: 'jump', kind: word };
      case 'raise':
        while (this.current && ![';', 'end', 'else'].includes(this.word ?? '')) this.at++;
        return { type: 'jump', kind: 'exit' };
      default:
    }
    const expression = this.expression();
    if (this.accept(':=')) return { type: 'assign', target: expression, value: this.expression(), line };
    if (expression.type !== 'chain') throw new ScriptSyntaxError('comando sem chamada');
    return { type: 'call', expression, line };
  }

  /** Corpo de `then`, `else`, `do` e de cada opção do `case`: um comando só, que pode ser vazio. */
  private nested(): Statement {
    if (!this.current || this.word === ';' || LIST_ENDS.has(this.word ?? '')) return { type: 'empty' };
    return this.statementOrUnread();
  }

  private ifStatement(line: number): Statement {
    this.at++;
    const [condition, conditionText] = this.withText(() => this.expression());
    this.expect('then');
    const then = this.nested();
    // `; else` não é Delphi, mas o TestComplete aceita e os projetos usam.
    if (this.word === ';' && this.valueAt(this.at + 1) === 'else') this.at++;
    return { type: 'if', condition, conditionText, then, otherwise: this.accept('else') ? this.nested() : null, line };
  }

  private forStatement(line: number): Statement {
    this.at++;
    const variable = this.current;
    if (variable?.kind !== 'word') throw new ScriptSyntaxError('esperada a variável do for');
    this.at++;
    this.expect(':=');
    const from = this.expression();
    const down = this.word === 'downto';
    if (!down) this.expect('to');
    else this.at++;
    const to = this.expression();
    this.expect('do');
    return { type: 'for', variable: variable.value, from, to, down, body: this.nested(), line };
  }

  private tryStatement(): Statement {
    this.at++;
    const body = this.statements();
    let always: Statement[] = [];
    if (this.accept('finally')) always = this.statements();
    else if (this.accept('except')) {
      do this.statements();
      while (this.accept('else'));
    }
    this.expect('end');
    return { type: 'try', body, always };
  }

  private caseStatement(line: number): Statement {
    this.at++;
    const [selector, selectorText] = this.withText(() => this.expression());
    this.expect('of');
    const branches: CaseBranch[] = [];
    let otherwise: Statement | null = null;
    while (this.current && this.word !== 'end') {
      if (this.accept(';')) continue;
      if (this.accept('else')) {
        otherwise = { type: 'block', body: this.statements() };
        break;
      }
      const values = [this.rangeOrValue()];
      while (this.accept(',')) values.push(this.rangeOrValue());
      this.expect(':');
      branches.push({ values, body: this.nested() });
    }
    this.expect('end');
    return { type: 'case', selector, selectorText, branches, otherwise, line };
  }
}

/** Comandos de um procedimento, sem o `begin` e o `end` de fora. O que não entende vira `unread`. */
export const parseStatements = (tokens: readonly ScriptToken[]): Statement[] => new ScriptParser(tokens).parseBody();
