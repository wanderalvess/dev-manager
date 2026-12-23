export type ScriptTokenKind = 'word' | 'text' | 'number' | 'symbol';

export interface ScriptToken {
  kind: ScriptTokenKind;
  /** Palavras em minúsculas, porque o DelphiScript não diferencia; textos já sem as aspas. */
  value: string;
  /** Como está no arquivo, para mostrar nomes à pessoa. */
  raw: string;
  line: number;
}

const WORD_START = /[A-Za-z_\u00c0-\u024f]/;
const WORD_PART = /[A-Za-z_0-9\u00c0-\u024f]/;
const TWO_CHAR_SYMBOLS = new Set([':=', '<>', '<=', '>=', '..']);

const isDigit = (c: string | undefined): boolean => c !== undefined && c >= '0' && c <= '9';

/** Posição do fim do comentário que começa em `i`, ou -1 quando não há comentário ali. */
function commentEnd(source: string, i: number): number {
  const close = (mark: string, from: number): number => {
    const at = source.indexOf(mark, from);
    return at < 0 ? source.length : at + mark.length;
  };
  if (source[i] === '{') return close('}', i + 1);
  if (source.startsWith('(*', i)) return close('*)', i + 2);
  if (!source.startsWith('//', i)) return -1;
  const lineEnd = source.indexOf('\n', i);
  return lineEnd < 0 ? source.length : lineEnd;
}

/** Texto do DelphiScript: pedaços entre aspas e códigos `#13` colados formam um texto só. */
function readText(source: string, start: number): { value: string; end: number } {
  let i = start;
  let value = '';
  while (source[i] === "'" || (source[i] === '#' && isDigit(source[i + 1]))) {
    if (source[i] === '#') {
      const digits = /^\d+/.exec(source.slice(i + 1, i + 8))?.[0] ?? '';
      value += String.fromCharCode(Number(digits));
      i += 1 + digits.length;
      continue;
    }
    i++;
    // Um texto não passa da linha: aspa esquecida não engole o resto do arquivo.
    while (i < source.length && source[i] !== '\n') {
      if (source[i] !== "'") value += source[i++];
      else if (source[i + 1] === "'") {
        value += "'";
        i += 2;
      } else break;
    }
    if (source[i] === "'") i++;
  }
  return { value: value.replace(/\r$/, ''), end: i };
}

function readNumber(source: string, start: number): number {
  let i = start + 1;
  if (source[start] === '$') {
    while (/[0-9A-Fa-f]/.test(source[i] ?? '')) i++;
    return i;
  }
  while (isDigit(source[i])) i++;
  if (source[i] === '.' && isDigit(source[i + 1])) {
    i++;
    while (isDigit(source[i])) i++;
  }
  const exponent = /^[eE][+-]?\d+/.exec(source.slice(i, i + 8))?.[0] ?? '';
  return i + exponent.length;
}

export function tokenizeScript(source: string): ScriptToken[] {
  const tokens: ScriptToken[] = [];
  let line = 1;
  let i = 0;
  const push = (kind: ScriptTokenKind, end: number, value: string) => {
    tokens.push({ kind, value, raw: source.slice(i, end), line });
    i = end;
  };
  while (i < source.length) {
    const c = source[i];
    if (c === '\n') line++;
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    const skipTo = commentEnd(source, i);
    if (skipTo >= 0) {
      for (; i < skipTo; i++) if (source[i] === '\n') line++;
      continue;
    }
    if (c === "'" || (c === '#' && isDigit(source[i + 1]))) {
      const text = readText(source, i);
      push('text', text.end, text.value);
    } else if (isDigit(c) || (c === '$' && /[0-9A-Fa-f]/.test(source[i + 1] ?? ''))) {
      const end = readNumber(source, i);
      push('number', end, source.slice(i, end));
    } else if (WORD_START.test(c)) {
      let end = i + 1;
      while (end < source.length && WORD_PART.test(source[end])) end++;
      push('word', end, source.slice(i, end).toLowerCase());
    } else {
      const end = i + (TWO_CHAR_SYMBOLS.has(source.slice(i, i + 2)) ? 2 : 1);
      push('symbol', end, source.slice(i, end));
    }
  }
  return tokens;
}
