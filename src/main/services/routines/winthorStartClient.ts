import fs from 'fs';
import http from 'http';
import type { RoutineLaunchResult } from '../../../shared/types';
import { readWStartLog, type RoutineLaunchOutcome } from '../../../shared/winthorStartLog';
import { WATCH_STARTUP_MS, watchRoutineWindow, type RoutineWatcher } from './routineWindowWatcher';

/** Onde o WinThor Start escreve o desfecho de cada abertura; o caminho é fixo nele, como o resto do spool. */
export const WSTART_LOG = 'C:\\WinThor\\Spool\\WStart\\WStart.log';
/** Cada leitura pega só o que entrou depois do pedido; o limite protege de um log trocado ou enorme. */
const MAX_LOG_CHUNK = 1024 * 1024;

export interface WinthorStartTiming {
  /** Limite da espera inteira. Fica abaixo de 60 s, o limite padrão de quem chama pela tool MCP. */
  timeoutMs: number;
  pollMs: number;
  /** Depois da resposta, quanto esperar o pedido aparecer no log antes de dizer só "pedido enviado" */
  logGraceMs: number;
  /** Depois de carregada, quanto esperar a janela da rotina */
  windowMs: number;
}

const DEFAULT_TIMING: WinthorStartTiming = { timeoutMs: 55_000, pollMs: 300, logGraceMs: 2500, windowMs: 15_000 };

export interface OpenRoutineRequest {
  routineCode: string;
  programName?: string;
  port: number;
  /** Parâmetros da sessão (token e senha do banco): nunca vão para log nem para mensagem */
  payload: Record<string, string>;
  origin: string;
  logFile?: string;
  timing?: WinthorStartTiming;
  watchWindow?: RoutineWatcher;
}

/** O WinThor Start responde na porta local? Qualquer resposta HTTP abaixo de 500 serve: o formato varia por versão. */
export function isWinthorStartRunning(port: number, timeoutMs = 1500): Promise<boolean> {
  return new Promise((resolve) => {
    const req = http.get({ hostname: 'localhost', port, path: '/datasnap/rest/TServicos/GetVersao', timeout: timeoutMs }, (res) => {
      res.resume();
      resolve((res.statusCode ?? 500) < 500);
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', () => resolve(false));
  });
}

function logSize(file: string): number {
  try {
    return fs.statSync(file).size;
  } catch {
    return 0;
  }
}

/** O que entrou no log depois de `from`. Log menor que antes foi recriado: vale desde o começo. */
function readLogSince(file: string, from: number): string {
  let fd: number | undefined;
  try {
    fd = fs.openSync(file, 'r');
    const { size } = fs.fstatSync(fd);
    const start = Math.max(size < from ? 0 : from, size - MAX_LOG_CHUNK);
    const buffer = Buffer.alloc(size - start);
    const read = fs.readSync(fd, buffer, 0, buffer.length, start);
    return buffer.toString('latin1', 0, read);
  } catch {
    return '';
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

function postOpenRoutine({ routineCode, port, payload, origin }: OpenRoutineRequest, timeoutMs: number): Promise<RoutineLaunchResult> {
  return new Promise((resolve) => {
    const body = JSON.stringify(payload);
    const req = http.request(
      {
        hostname: 'localhost',
        port,
        path: `/datasnap/rest/TServicos/AbrirRotina/${routineCode}`,
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=UTF-8', 'Content-Length': Buffer.byteLength(body), Accept: 'application/json', Origin: origin },
        timeout: timeoutMs
      },
      (res) => {
        let text = '';
        res.on('data', (c) => (text += c));
        res.on('end', () => {
          if (!res.statusCode || res.statusCode < 200 || res.statusCode >= 300) {
            resolve({ success: false, error: 'WINTHOR_START_HTTP_ERROR', message: `WinThor Start retornou HTTP ${res.statusCode} ao tentar abrir a rotina ${routineCode}.` });
            return;
          }
          try {
            const json = JSON.parse(text);
            if (json?.status === 'ERRO') {
              resolve({ success: false, error: 'WINTHOR_START_ERROR', message: `O WinThor Start recusou a inicialização da rotina ${routineCode}: ${json.msg || 'sem motivo informado'}` });
              return;
            }
          } catch {
            // Sem JSON, vale o status HTTP
          }
          resolve({ success: true });
        });
      }
    );
    req.on('timeout', () => {
      resolve({ success: false, error: 'WINTHOR_START_TIMEOUT', message: `Tempo limite esgotado ao aguardar resposta do serviço WinThor Start na porta ${port}.` });
      req.destroy();
    });
    req.on('error', (err) => resolve({ success: false, winthorStartOffline: true, error: 'WINTHOR_START_OFFLINE', message: `O serviço WinThor Start não está em execução na porta ${port} (${err.message}).` }));
    req.end(body);
  });
}

function fromOutcome(outcome: RoutineLaunchOutcome, routineCode: string, elapsedMs: number): RoutineLaunchResult {
  const ok = (message: string): RoutineLaunchResult => ({ success: true, outcome, elapsedMs, message });
  const failed = (message: string): RoutineLaunchResult => ({ success: false, outcome, elapsedMs, error: 'WINTHOR_START_NOT_OPENED', message });
  switch (outcome.kind) {
    case 'opened':
      return ok(`Rotina ${routineCode} aberta pelo WinThor Start.`);
    case 'loaded':
      return ok(`O WinThor Start iniciou a rotina ${routineCode}, mas o Hub não confirmou se a janela dela abriu.`);
    case 'notice':
      return ok(`A rotina ${routineCode} iniciou e parou num aviso. Leia o aviso na tela: ${outcome.detail || 'sem título'}`);
    case 'closed':
      return failed(`A rotina ${routineCode} iniciou e fechou em seguida.`);
    case 'missing-file':
      return failed(`A rotina ${routineCode} não abriu: falta o arquivo ${outcome.objects?.[0]}.`);
    default:
      return failed(`A rotina ${routineCode} não abriu. O WinThor Start registrou: ${outcome.detail}`);
  }
}

/** Pede a abertura e acompanha o log até saber o desfecho. O pedido vai uma vez só: repetir abriria a rotina duas vezes. */
export async function openViaWinthorStart(request: OpenRoutineRequest): Promise<RoutineLaunchResult> {
  const { routineCode, programName, port, logFile = WSTART_LOG, timing = DEFAULT_TIMING, watchWindow = watchRoutineWindow } = request;
  const from = logSize(logFile);
  const startedAt = Date.now();
  let reply: RoutineLaunchResult | undefined;
  let repliedAt = 0;
  void postOpenRoutine(request, timing.timeoutMs).then((r) => {
    reply = r;
    repliedAt = Date.now();
  });

  while (Date.now() - startedAt < timing.timeoutMs) {
    await new Promise((resolve) => setTimeout(resolve, timing.pollMs));
    // A resposta é vista antes do log: o que ela já causou no log entra nesta mesma leitura
    const answered = reply;
    const reading = readWStartLog(readLogSince(logFile, from), routineCode);
    if (reading.outcome?.kind === 'loaded') {
      // O que sobra da espera inteira, já descontado o início do PowerShell
      const limitMs = Math.min(timing.windowMs, timing.timeoutMs - (Date.now() - startedAt) - WATCH_STARTUP_MS);
      const seen = limitMs > 0 ? await watchWindow({ routineCode, programName, since: startedAt, limitMs }) : undefined;
      return fromOutcome(seen ?? reading.outcome, routineCode, Date.now() - startedAt);
    }
    if (reading.outcome) return fromOutcome(reading.outcome, routineCode, Date.now() - startedAt);
    if (answered && !answered.success) return answered;
    if (answered && !reading.requested && Date.now() - repliedAt >= timing.logGraceMs) break;
  }
  if (reply?.success) {
    return { success: true, elapsedMs: Date.now() - startedAt, message: `Pedido da rotina ${routineCode} enviado ao WinThor Start. O log dele não confirmou se ela abriu.` };
  }
  return reply ?? { success: false, error: 'WINTHOR_START_TIMEOUT', message: `Tempo limite esgotado ao aguardar resposta do serviço WinThor Start na porta ${port}.` };
}
