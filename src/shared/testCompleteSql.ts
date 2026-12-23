import { isReadOnlySql } from './sqlSplitUtils';

/** Percorre o SQL separando os textos entre aspas do resto. Uma aspa sem par vai até o fim. */
const splitQuoted = (sql: string): string[] => sql.split(/('(?:[^']|'')*(?:'|$))/);

/** Uma linha só, sem comentários `--` nem `;` final. O que está entre aspas não muda. */
export function normalizeScriptSql(sql: string): string {
  const text = splitQuoted(sql)
    .map((piece, i) => (i % 2 === 1 ? piece : piece.replace(/--[^\n]*/g, ' ').replace(/\s+/g, ' ')))
    .join('');
  return text.trim().replace(/[;\s]+$/, '');
}

export const changesData = (sql: string): boolean => !isReadOnlySql(sql);

/** Cobre com espaços o que está entre aspas e as subconsultas, mantendo as posições do texto original. */
function maskInner(sql: string): string {
  const chars = splitQuoted(sql)
    .map((piece, i) => (i % 2 === 1 ? ' '.repeat(piece.length) : piece))
    .join('')
    .split('');
  const open: boolean[] = [];
  const text = chars.join('');
  chars.forEach((char, i) => {
    if (char === ')') open.pop();
    if (open.includes(true)) chars[i] = ' ';
    if (char === '(') open.push(/^\(\s*(select|with)\b/i.test(text.slice(i, i + 40)));
  });
  return chars.join('');
}

/** Posições de `separator` (com a marca `y`) fora de qualquer parêntese. O texto já vem sem as aspas. */
function topLevelPositions(masked: string, separator: RegExp): number[] {
  const found: number[] = [];
  let depth = 0;
  for (let i = 0; i < masked.length; i++) {
    if (masked[i] === '(') depth++;
    else if (masked[i] === ')') depth--;
    else if (depth === 0) {
      separator.lastIndex = i;
      if (separator.test(masked)) found.push(i);
    }
  }
  return found;
}

/** Colunas comparadas no WHERE, para a pessoa ver de qual registro se trata. */
function filteredColumns(where: string): string[] {
  const names = Array.from(maskInner(where).matchAll(/([A-Za-z_][\w$.]*)\s*(?:=|<>|<=?|>=?|\bin\b|\blike\b)/gi), (m) => m[1]);
  return names.map((name) => name.split('.').pop() ?? name).filter((name) => !/^(where|and|or|not)$/i.test(name));
}

/**
 * SELECT que mostra o que um UPDATE ou DELETE vai mudar, para anotar antes de rodar o comando.
 * Devolve null para INSERT, que não tem valor anterior, e para o que não souber ler.
 */
export function previewSelect(sql: string): string | null {
  const removal = /^\s*DELETE\s+(?:FROM\s+)?([^\s(]+)([\s\S]*)$/i.exec(sql);
  if (removal) return `SELECT * FROM ${removal[1]}${removal[2]}`;
  const update = /^\s*UPDATE\s+([^\s(]+(?:\s+(?!SET\b)\w+)?)\s+SET\s+/i.exec(sql);
  if (!update) return null;
  const rest = sql.slice(update[0].length);
  const masked = maskInner(rest);
  const [whereAt = rest.length] = topLevelPositions(masked, /(?<!\w)where\b/iy);
  const where = rest.slice(whereAt).trim();
  const starts = [0, ...topLevelPositions(masked.slice(0, whereAt), /,/y).map((at) => at + 1)];
  const changed = starts.map((start, i) => {
    const assignment = rest.slice(start, i + 1 < starts.length ? starts[i + 1] - 1 : whereAt);
    return assignment.split('=')[0].trim().split('.').pop() ?? '';
  });
  if (changed.some((column) => !/^[\w$"]+$/.test(column))) return null;
  const columns: string[] = [];
  for (const column of [...filteredColumns(where), ...changed]) {
    if (!columns.some((c) => c.toLowerCase() === column.toLowerCase())) columns.push(column);
  }
  return `SELECT ${columns.join(', ')} FROM ${update[1]}${where ? ` ${where}` : ''}`;
}

/** Tabela principal de um SELECT, em maiúsculas; null quando não há. */
export const mainTable = (sql: string): string | null => /\bFROM\s+([A-Za-z_][\w$.]*)/i.exec(sql)?.[1].toUpperCase() ?? null;
