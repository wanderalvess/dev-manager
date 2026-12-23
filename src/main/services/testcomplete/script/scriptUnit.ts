import path from 'path';
import type { Statement } from './scriptAst';
import { BLOCK_OPENERS, parseStatements } from './scriptParser';
import { tokenizeScript } from './scriptTokens';
import type { ScriptToken } from './scriptTokens';

export interface ScriptParameter {
  /** Em minúsculas, como as variáveis. */
  name: string;
  /** Valor padrão do parâmetro; null quando não tem. */
  fallback: ScriptToken[] | null;
}

export interface ScriptProcedure {
  unit: string;
  name: string;
  file: string;
  line: number;
  parameters: ScriptParameter[];
  isFunction: boolean;
  /** Lido só quando o procedimento é usado: uma biblioteca tem muito mais código do que um cenário chama. */
  body(): Statement[];
}

/** Os procedimentos de acesso ao banco ficam em unidades com este começo de nome, por convenção dos projetos. */
export const isDatabaseUnit = (unit: string): boolean => /^libdb/i.test(unit);

function parseParameters(tokens: readonly ScriptToken[]): ScriptParameter[] {
  const groups: ScriptToken[][] = [[]];
  for (const token of tokens) {
    if (token.kind === 'symbol' && token.value === ';') groups.push([]);
    else groups[groups.length - 1].push(token);
  }
  return groups.flatMap((group) => {
    const equals = group.findIndex((t) => t.kind === 'symbol' && t.value === '=');
    const fallback = equals < 0 ? null : group.slice(equals + 1);
    const typeStart = group.findIndex((t) => t.kind === 'symbol' && (t.value === ':' || t.value === '='));
    return group
      .slice(0, typeStart < 0 ? undefined : typeStart)
      .filter((t) => t.kind === 'word' && !['var', 'const', 'out'].includes(t.value))
      .map((t) => ({ name: t.value, fallback }));
  });
}

/** Posição logo depois do fechamento do parêntese aberto em `open`. */
function afterParenthesis(tokens: readonly ScriptToken[], open: number): number {
  let depth = 0;
  for (let i = open; i < tokens.length; i++) {
    if (tokens[i].kind !== 'symbol') continue;
    if (tokens[i].value === '(') depth++;
    else if (tokens[i].value === ')' && --depth === 0) return i + 1;
  }
  return tokens.length;
}

/** Posição do `end` que fecha o `begin` em `begin`. Depois de um ponto, `End` é nome de propriedade. */
function matchingEnd(tokens: readonly ScriptToken[], begin: number): number {
  let depth = 0;
  for (let i = begin; i < tokens.length; i++) {
    if (tokens[i].kind !== 'word' || tokens[i - 1]?.raw === '.') continue;
    if (BLOCK_OPENERS.has(tokens[i].value)) depth++;
    else if (tokens[i].value === 'end' && --depth === 0) return i;
  }
  return tokens.length;
}

const isWord = (token: ScriptToken | undefined, ...values: string[]): boolean => token?.kind === 'word' && values.includes(token.value);

/** Lista os procedimentos de um arquivo `.sd`. O código deles não é interpretado aqui. */
export function indexScriptUnit(file: string, source: string): ScriptProcedure[] {
  const unit = path.basename(file, path.extname(file));
  const tokens = tokenizeScript(source);
  const procedures: ScriptProcedure[] = [];
  let i = 0;
  while (i < tokens.length) {
    const name = tokens[i + 1];
    if (!isWord(tokens[i], 'procedure', 'function') || name?.kind !== 'word') {
      i++;
      continue;
    }
    const isFunction = tokens[i].value === 'function';
    const line = tokens[i].line;
    let next = i + 2;
    let parameters: ScriptParameter[] = [];
    if (tokens[next]?.raw === '(') {
      const end = afterParenthesis(tokens, next);
      parameters = parseParameters(tokens.slice(next + 1, end - 1));
      next = end;
    }
    // Declaração sem corpo (`forward`) chega primeiro ao próximo cabeçalho.
    while (next < tokens.length && !isWord(tokens[next], 'begin', 'procedure', 'function')) next++;
    if (!isWord(tokens[next], 'begin')) {
      i = next;
      continue;
    }
    const end = matchingEnd(tokens, next);
    const body = tokens.slice(next + 1, end);
    let parsed: Statement[] | null = null;
    procedures.push({ unit, name: name.raw, file, line, parameters, isFunction, body: () => (parsed ??= parseStatements(body)) });
    i = end + 1;
  }
  return procedures;
}
