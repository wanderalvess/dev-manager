/**
 * Leitura do `WStart.log`, onde o WinThor Start escreve o que aconteceu com cada pedido de abertura: a resposta do pedido
 * só diz que ele foi aceito. "Foi carregada" (`loaded`) é o programa iniciado; se a rotina ficou aberta, quem diz são as
 * janelas dela (`routineWindow.ts`). Lógica pura sobre o texto (spec abertura-de-rotina).
 */

export type RoutineLaunchOutcomeKind =
  /** Janela da rotina vista na tela */
  | 'opened'
  /** O WinThor Start iniciou o programa, mas a janela não foi confirmada */
  | 'loaded'
  /** A rotina parou num aviso */
  | 'notice'
  /** Fechou logo depois de iniciar */
  | 'closed'
  /** O Windows não achou uma DLL que ela usa */
  | 'missing-file'
  | 'dependencies' | 'file-in-use' | 'session' | 'network-dir' | 'oracle-client' | 'oracle' | 'crash' | 'failed';

export interface RoutineLaunchOutcome {
  kind: RoutineLaunchOutcomeKind;
  /** A linha do log, ou o texto da janela, que decidiu o desfecho */
  detail: string;
  /** Objetos do banco abaixo do exigido (`dependencies`) ou o arquivo que falta (`missing-file`) */
  objects?: string[];
}

export interface WStartReading {
  /** O log já registrou o pedido desta rotina */
  requested: boolean;
  outcome?: RoutineLaunchOutcome;
}

const REQUEST = /Solicita\S*o de abertura da rotina\s*\[\s*(\d+)\s*\]/i;
const MAX_DETAIL = 400;

/** O arquivo é Latin-1, mas os acentos variam com a versão: os padrões não dependem deles. */
const PATTERNS: [RegExp, RoutineLaunchOutcomeKind][] = [
  [/Rotina foi carregada/i, 'loaded'],
  [/possui depend\S*ncias desatualizadas/i, 'dependencies'],
  [/N\S*o \S+ poss\S*vel utilizar o arquivo/i, 'file-in-use'],
  [/Par\S*metros necess\S*rios faltando/i, 'session'],
  [/diret\S*rio de rede/i, 'network-dir'],
  // Sem o Oracle Client de 32 bits, nem chega a tentar o banco
  [/Invalid Oracle Home|Cannot load OCI|\boci\.dll/i, 'oracle-client'],
  [/\bORA-\d{5}/, 'oracle'],
  [/Access violation/i, 'crash'],
  [/Erro ao carregar a rotina/i, 'failed']
];

function dependencyNames(line: string): string[] {
  try {
    const list: unknown = JSON.parse(line.slice(line.indexOf('[')));
    if (!Array.isArray(list)) return [];
    return [...new Set(list.map((d) => String((d as { rotina?: unknown })?.rotina ?? '').trim()).filter(Boolean))];
  } catch {
    return [];
  }
}

/** O desfecho do último pedido desta rotina no trecho do log. Linha ainda sem o fim é ignorada: pode estar pela metade. */
export function readWStartLog(text: string, routineCode: string): WStartReading {
  const lines = text.slice(0, text.lastIndexOf('\n') + 1).split(/\r?\n/);
  const code = Number(routineCode);
  let start = -1;
  lines.forEach((line, i) => {
    const m = REQUEST.exec(line);
    if (m && Number(m[1]) === code) start = i;
  });
  if (start < 0) return { requested: false };
  for (const line of lines.slice(start + 1)) {
    if (REQUEST.test(line)) break;
    const hit = PATTERNS.find(([re]) => re.test(line));
    if (!hit) continue;
    const detail = line.replace(/^[\d/]+ [\d:]+\|\s*/, '').trim().slice(0, MAX_DETAIL);
    return { requested: true, outcome: { kind: hit[1], detail, ...(hit[1] === 'dependencies' ? { objects: dependencyNames(line) } : {}) } };
  }
  return { requested: true };
}
