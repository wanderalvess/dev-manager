/**
 * Nível de cada linha do log de um container (plano-tela-containers, B4).
 * Formatos vistos: `| DEBUG |` do Karaf/pax-logging, níveis soltos (`ERROR`, `WARN`, `[INFO]`) e
 * linhas de continuação de stack trace, que herdam o nível da linha anterior.
 */
import { isStackTraceLine } from './logsFilterUtils';

export type ContainerLogLevel = 'ERROR' | 'WARN' | 'INFO' | 'DEBUG' | 'TRACE';
export const CONTAINER_LOG_LEVELS: ContainerLogLevel[] = ['ERROR', 'WARN', 'INFO', 'DEBUG', 'TRACE'];

const PIPE_LEVEL = /\|\s*(ERROR|WARN|WARNING|INFO|DEBUG|TRACE|FATAL|SEVERE)\s*\|/i;
const WORD_LEVEL = /(?:^|[\s[(\]:])(ERROR|WARN|WARNING|INFO|DEBUG|TRACE|FATAL|SEVERE)(?=$|[\s\]):,])/;

function normalize(raw: string): ContainerLogLevel {
  const up = raw.toUpperCase();
  if (up === 'FATAL' || up === 'SEVERE') return 'ERROR';
  if (up === 'WARNING') return 'WARN';
  return up as ContainerLogLevel;
}

/** Nível declarado na linha; null se a linha não declara (continuação, texto livre). */
export function parseLogLevel(line: string): ContainerLogLevel | null {
  const pipe = PIPE_LEVEL.exec(line);
  if (pipe) return normalize(pipe[1]);
  // Só maiúsculas soltas: "error" no meio de uma frase não define o nível.
  const word = WORD_LEVEL.exec(line);
  if (word) return normalize(word[1]);
  if (/^\s*(?:Exception in thread|[\w.$]+(?:Exception|Error)(?::|$))/.test(line)) return 'ERROR';
  return null;
}

export interface LeveledLine {
  text: string;
  /** null quando nenhuma linha anterior declarou nível. */
  level: ContainerLogLevel | null;
}

/** Atribui nível a cada linha; continuações (stack trace, linhas sem nível) herdam o da anterior. */
export function classifyLogLines(lines: string[]): LeveledLine[] {
  let current: ContainerLogLevel | null = null;
  return lines.map((text) => {
    const own = isStackTraceLine(text) ? null : parseLogLevel(text);
    if (own) current = own;
    else if (text.trim() === '') return { text, level: current };
    return { text, level: own ?? current };
  });
}

export type LevelCounts = Record<ContainerLogLevel, number> & { none: number };

export function countLevels(lines: LeveledLine[]): LevelCounts {
  const counts: LevelCounts = { ERROR: 0, WARN: 0, INFO: 0, DEBUG: 0, TRACE: 0, none: 0 };
  for (const l of lines) counts[l.level ?? 'none']++;
  return counts;
}

/**
 * Filtra por níveis ocultos e por texto (sem diferenciar maiúsculas). Linhas sem nível só somem
 * se o texto não casar; nunca são ocultadas pelo nível.
 */
export function filterLeveledLines(
  lines: LeveledLine[],
  hidden: ReadonlySet<ContainerLogLevel>,
  text: string
): LeveledLine[] {
  const q = text.trim().toLowerCase();
  return lines.filter(
    (l) => (l.level === null || !hidden.has(l.level)) && (!q || l.text.toLowerCase().includes(q))
  );
}

/** Classe de cor por nível. O fundo do log é sempre escuro (console), por isso o cinza cru. */
export function levelTextClass(level: ContainerLogLevel | null): string {
  switch (level) {
    case 'ERROR':
      return 'text-danger';
    case 'WARN':
      return 'text-warning';
    case 'DEBUG':
    case 'TRACE':
      // eslint-disable-next-line no-restricted-syntax -- fundo de console fixo escuro
      return 'text-zinc-500';
    default:
      // eslint-disable-next-line no-restricted-syntax -- fundo de console fixo escuro
      return 'text-zinc-200';
  }
}

/** Índices (na lista dada) das linhas que contêm o termo, sem diferenciar maiúsculas. */
export function findMatchIndices(lines: LeveledLine[], term: string): number[] {
  const q = term.trim().toLowerCase();
  if (!q) return [];
  const out: number[] = [];
  lines.forEach((l, i) => {
    if (l.text.toLowerCase().includes(q)) out.push(i);
  });
  return out;
}

/** Quebra a linha em trechos para destacar as ocorrências do termo. */
export function splitHighlight(text: string, term: string): { text: string; match: boolean }[] {
  const q = term.trim().toLowerCase();
  if (!q) return [{ text, match: false }];
  const lower = text.toLowerCase();
  const parts: { text: string; match: boolean }[] = [];
  let from = 0;
  for (let at = lower.indexOf(q); at !== -1; at = lower.indexOf(q, at + q.length)) {
    if (at > from) parts.push({ text: text.slice(from, at), match: false });
    parts.push({ text: text.slice(at, at + q.length), match: true });
    from = at + q.length;
  }
  if (from < text.length) parts.push({ text: text.slice(from), match: false });
  return parts.length ? parts : [{ text, match: false }];
}

/** Próximo índice circular (dir 1 = próximo, -1 = anterior). */
export function stepMatch(current: number, total: number, dir: 1 | -1): number {
  if (total === 0) return -1;
  if (current < 0) return dir === 1 ? 0 : total - 1;
  return (current + dir + total) % total;
}

/**
 * O log começa depois da criação do container e veio menos linhas que o pedido: o Docker já descartou
 * o início (rotação do json-file). Datas inválidas não geram aviso.
 */
export function logStartWasLost(firstLine: string | undefined, createdIso: string, received: number, requested: number): boolean {
  if (!firstLine || received >= requested) return false;
  const ts = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})/.exec(firstLine);
  const first = ts ? Date.parse(`${ts[1]}Z`) : NaN;
  const created = Date.parse(createdIso.replace(' ', 'T').replace(/ ([+-]\d{2})(\d{2}).*$/, '$1:$2'));
  if (Number.isNaN(first) || Number.isNaN(created)) return false;
  return first - created > 60_000;
}
