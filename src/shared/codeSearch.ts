import type { DbCodeLine } from './databaseCodeTypes';

export interface CodeSearchTerm {
  text: string;
  wholeWord: boolean;
}

/** Letra, dígito e os sinais que fazem parte de um nome no banco (`_`, `$` e `#`). */
const NAME_CHAR = '[\\p{L}\\p{N}_$#]';

/** Expressão da busca, sem diferenciar maiúsculas. `PCPED` como palavra inteira não casa com `PCPEDC` nem com `VW_PCPED`. */
function termPattern({ text, wholeWord }: CodeSearchTerm): RegExp {
  const escaped = text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  return new RegExp(wholeWord ? `(?<!${NAME_CHAR})${escaped}(?!${NAME_CHAR})` : escaped, 'giu');
}

/** Linhas do código que têm o texto, numeradas a partir de `firstLine`. */
export function matchingLines(code: string, term: CodeSearchTerm, firstLine = 1): DbCodeLine[] {
  const pattern = termPattern(term);
  return code
    .split(/\r?\n/)
    .map((text, i) => ({ line: firstLine + i, text: text.trimEnd() }))
    .filter(({ text }) => text.search(pattern) >= 0);
}

/** Quebra a linha em trechos, marcando os que casam com a busca, para o destaque na tela. */
export function highlightParts(line: string, term: CodeSearchTerm): Array<{ text: string; hit: boolean }> {
  const parts: Array<{ text: string; hit: boolean }> = [];
  let at = 0;
  for (const match of line.matchAll(termPattern(term))) {
    if (match.index > at) parts.push({ text: line.slice(at, match.index), hit: false });
    parts.push({ text: match[0], hit: true });
    at = match.index + match[0].length;
  }
  if (at < line.length) parts.push({ text: line.slice(at), hit: false });
  return parts;
}
