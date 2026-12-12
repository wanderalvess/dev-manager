/**
 * Streaming de `docker logs -f` para o modal de logs (plano-tela-containers, B7). Só no Electron: o servidor
 * HTTP continua com polling. O renderer reconecta com `--since` quando o stream termina (o `-f` acaba quando o
 * container para) e limita o próprio buffer.
 */
import { spawn, type ChildProcess } from 'child_process';
import type { DockerContext } from './dockerContext';
import { normalizeLogsSince } from '../../../shared/dockerLogsSince';

/** Streams abertos ao mesmo tempo; o mais antigo é fechado ao passar do limite. */
export const MAX_LOG_STREAMS = 4;

export interface LogStreamHandlers {
  onData: (chunk: string) => void;
  onEnd: (code: number | null) => void;
}

/** Monta os argumentos de `docker logs -f`; linhas entre 10 e 5.000, `since` só se válido. */
export function buildLogStreamArgs(containerId: string, tail: number, since?: string): string[] {
  const safeTail = Math.min(Math.max(Math.floor(Number(tail)) || 200, 0), 5000);
  const safeSince = normalizeLogsSince(since);
  return ['-f', '--tail', String(safeTail), '--timestamps', ...(safeSince ? ['--since', safeSince] : []), containerId];
}

export class DockerLogStreams {
  private streams = new Map<string, ChildProcess>();
  private seq = 0;

  constructor(
    private readonly ctx: DockerContext,
    private readonly spawnFn: typeof spawn = spawn
  ) {}

  async start(containerId: string, tail: number, since: string | undefined, handlers: LogStreamHandlers): Promise<string> {
    if (!this.ctx.isValidContainerId(containerId)) throw new Error('Identificador de container inválido.');
    const { binary, finalArgs } = await this.ctx.resolveCommandAndArgs('logs', buildLogStreamArgs(containerId, tail, since));

    while (this.streams.size >= MAX_LOG_STREAMS) {
      const oldest = this.streams.keys().next().value as string;
      this.stop(oldest);
    }

    const streamId = `logs-${++this.seq}`;
    const child = this.spawnFn(binary, finalArgs, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    this.streams.set(streamId, child);
    // O docker escreve a saída do container em stdout e stderr; os dois vão para o mesmo log.
    child.stdout?.setEncoding('utf8');
    child.stderr?.setEncoding('utf8');
    child.stdout?.on('data', (d: string) => handlers.onData(d));
    child.stderr?.on('data', (d: string) => handlers.onData(d));
    let ended = false;
    const end = (code: number | null) => {
      if (ended) return;
      ended = true;
      this.streams.delete(streamId);
      handlers.onEnd(code);
    };
    child.on('error', () => end(-1));
    child.on('close', (code) => end(code));
    return streamId;
  }

  stop(streamId: string): boolean {
    const child = this.streams.get(streamId);
    if (!child) return false;
    this.streams.delete(streamId);
    child.kill();
    return true;
  }

  stopAll(): void {
    for (const id of [...this.streams.keys()]) this.stop(id);
  }

  get size(): number {
    return this.streams.size;
  }
}
