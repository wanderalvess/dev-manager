/**
 * Captura do log da subida de um ambiente (InfrStartEnvService): o `docker logs` do WTA em TRACE passa de 100 MB em
 * minutos e o início se perde na rotação do json-file (max-size 50m, max-file 5). A parte pura fica aqui: filtrar o
 * ruído, limitar o tamanho, nomear e podar os arquivos, e montar o comando que segue o log do container.
 */
import { maskDiagnostic } from './infrDiagnostic';

/** Teto do arquivo de uma subida: depois dele o resto é descartado e o fim do arquivo avisa. */
export const CAPTURE_MAX_BYTES = 5 * 1024 * 1024;
/** Quantos arquivos de subida ficam na pasta (os mais antigos saem). */
export const CAPTURE_KEEP_FILES = 20;

const NOISE = /\| (?:DEBUG|TRACE) +\|/;
const SAFE_CONTAINER = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/;
const TIMESTAMP = /^(\d{4}-\d{2}-\d{2}T[\d:.]+Z)\s/;

/** Linha de DEBUG/TRACE do Karaf (`... | DEBUG | ...`): ruído que não vai para o arquivo. */
export const isCaptureNoise = (line: string): boolean => NOISE.test(line);

export interface CaptureState {
  /** Resto de uma linha ainda sem quebra, junto com o próximo pedaço */
  partial: string;
  keptBytes: number;
  filtered: number;
  truncated: boolean;
  /** Hora (do `--timestamps` do Docker) da última linha vista, para reconectar com --since sem repetir */
  lastSeen?: string;
  /** Depois de reconectar: linhas com hora anterior a esta já foram gravadas */
  resumeAfter?: string;
}

export const newCaptureState = (): CaptureState => ({ partial: '', keptBytes: 0, filtered: 0, truncated: false });

/** Estado para a conexão seguinte (docker logs -f termina quando o container para): o que já foi gravado não se repete. */
export const resumeCapture = (s: CaptureState): CaptureState => ({ ...s, partial: '', resumeAfter: s.lastSeen });

/**
 * Recebe um pedaço do `docker logs --timestamps`, separa as linhas inteiras e devolve o texto a gravar (sem DEBUG/TRACE,
 * com a máscara de segredos) e o estado novo. Linhas com hora anterior à última vista antes da reconexão (o --since repete a
 * borda) são ignoradas. Com `final`, a linha incompleta que sobrou também sai.
 */
export function filterCaptureChunk(prev: CaptureState, chunk: string, opts: { maxBytes?: number; final?: boolean } = {}): { text: string; state: CaptureState } {
  const max = opts.maxBytes ?? CAPTURE_MAX_BYTES;
  const state: CaptureState = { ...prev };
  const raw = (state.partial + chunk).replace(/\r\n/g, '\n').split('\n');
  state.partial = opts.final ? '' : (raw.pop() ?? '');
  const kept: string[] = [];
  for (const line of raw) {
    if (!line.trim()) continue;
    const at = TIMESTAMP.exec(line)?.[1];
    if (at && state.resumeAfter && at < state.resumeAfter) continue;
    if (at) state.lastSeen = at;
    if (isCaptureNoise(line)) {
      state.filtered++;
      continue;
    }
    if (state.truncated) continue;
    const text = maskDiagnostic(line.length > 2000 ? `${line.slice(0, 2000)} [linha cortada]` : line);
    const size = Buffer.byteLength(text) + 1;
    if (state.keptBytes + size > max) {
      state.truncated = true;
      continue;
    }
    state.keptBytes += size;
    kept.push(text);
  }
  return { text: kept.length ? `${kept.join('\n')}\n` : '', state };
}

/** Nome do arquivo de uma subida: `subida-<ambiente>-<AAAAMMDD-HHMMSS>.log`, ou `undefined` com nome fora do padrão. */
export function captureFileName(env: string, at: Date): string | undefined {
  if (!SAFE_CONTAINER.test(env)) return undefined;
  const p = (n: number) => String(n).padStart(2, '0');
  const day = `${at.getFullYear()}${p(at.getMonth() + 1)}${p(at.getDate())}`;
  const time = `${p(at.getHours())}${p(at.getMinutes())}${p(at.getSeconds())}`;
  return `subida-${env}-${day}-${time}.log`;
}

/** Arquivos de captura a apagar para ficar com os `keep` mais recentes (o nome já ordena por data). */
export function capturesToPrune(names: string[], keep = CAPTURE_KEEP_FILES): string[] {
  const mine = names.filter((n) => /^subida-[A-Za-z0-9_.-]+-\d{8}-\d{6}\.log$/.test(n));
  const byDate = [...mine].sort((a, b) => (a.slice(-19) < b.slice(-19) ? -1 : a.slice(-19) > b.slice(-19) ? 1 : a < b ? -1 : 1));
  return byDate.slice(0, Math.max(0, byDate.length - keep));
}

/** Comando (bash, na distro) que segue o log de um container a partir de `since` (hora RFC 3339 em UTC). `undefined` com nome inseguro. */
export function captureLogsCommand(container: string, since: string): string | undefined {
  if (!SAFE_CONTAINER.test(container) || !/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(since)) return undefined;
  return `docker logs -f --timestamps --since ${since} ${container} 2>&1`;
}

export interface StartCaptureInfo {
  /** Caminho do arquivo no Windows */
  path: string;
  /** Linhas gravadas e linhas DEBUG/TRACE descartadas */
  lines: number;
  filtered: number;
  /** O arquivo chegou no teto e o resto foi descartado */
  truncated: boolean;
}

/** Texto curto para a tela: onde está o log da subida e o que ficou de fora. */
export function describeCapture(c: StartCaptureInfo): string {
  const extra = [c.filtered ? `${c.filtered} linhas DEBUG/TRACE de fora` : '', c.truncated ? 'cortado no limite de tamanho' : ''].filter(Boolean).join(', ');
  return `Log da subida: ${c.path}${extra ? ` (${extra})` : ''}`;
}
