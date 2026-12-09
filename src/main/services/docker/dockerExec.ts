/**
 * Console de comandos sem TTY (plano-tela-containers, C2): cada comando roda como
 * `docker exec <id> <shell> -lc "<comando>"`. Texto livre só chega aqui pelo IPC do Electron (ADR 0005);
 * servidor e MCP só executam comandos de leitura do catálogo, escolhidos por id.
 */
import { spawn, type ChildProcess } from 'child_process';
import type { DockerContext } from './dockerContext';
import {
  CONTAINER_COMMAND_SUGGESTIONS,
  readOnlySuggestionById,
  type DockerExecResult
} from '../../../shared/containerCommandSuggestions';

export const EXEC_SHELLS = ['bash', 'sh', 'zsh'] as const;
export type ExecShell = (typeof EXEC_SHELLS)[number];
export const EXEC_TIMEOUT_MS = 60_000;
export const EXEC_MAX_BYTES = 2 * 1024 * 1024;
export const EXEC_MAX_COMMAND = 4000;

export type ExecResult = DockerExecResult;

export interface ExecRequest {
  containerId: string;
  command: string;
  shell?: string;
}

/** Valida o pedido; devolve a mensagem de erro ou null. */
export function validateExecRequest(req: ExecRequest, isValidId: (id: string) => boolean): string | null {
  if (!req || typeof req.containerId !== 'string' || !isValidId(req.containerId)) return 'Identificador de container inválido.';
  if (typeof req.command !== 'string' || !req.command.trim()) return 'Comando vazio.';
  if (req.command.length > EXEC_MAX_COMMAND) return `Comando maior que ${EXEC_MAX_COMMAND} caracteres.`;
  if (req.command.includes('\0')) return 'Comando com caractere nulo.';
  if (req.shell !== undefined && !EXEC_SHELLS.includes(req.shell as ExecShell)) return 'Shell não suportado (use bash, sh ou zsh).';
  return null;
}

/**
 * `wsl -d <distro> -- docker exec ...` passa os argumentos por um shell do WSL, que expande `$VAR`, `$(...)` e crases
 * no host antes de chegar ao container (testado: `$(id -un)` voltava o usuário do WSL, e `v$session` virava `v`).
 * `--exec` entrega os argumentos como estão, sem o shell do host. Só vale para o console, que leva texto livre.
 */
export function withoutHostShell(binary: string, args: string[]): string[] {
  if (binary !== 'wsl') return args;
  const i = args.indexOf('--');
  return i === -1 ? args : [...args.slice(0, i), '--exec', ...args.slice(i + 1)];
}

export class DockerExecRunner {
  private running = new Map<string, ChildProcess>();
  private cancelled = new Set<string>();

  constructor(
    private readonly ctx: DockerContext,
    private readonly spawnFn: typeof spawn = spawn,
    private readonly limits = { timeoutMs: EXEC_TIMEOUT_MS, maxBytes: EXEC_MAX_BYTES }
  ) {}

  /** `runId` escolhido pelo chamador, para poder cancelar. */
  async run(runId: string, req: ExecRequest, onChunk?: (chunk: string) => void): Promise<ExecResult> {
    const invalid = validateExecRequest(req, (id) => this.ctx.isValidContainerId(id));
    const base = { output: '', exitCode: null, truncated: false, timedOut: false, cancelled: false };
    if (invalid) return { ...base, success: false, error: invalid };
    if (this.running.has(runId)) return { ...base, success: false, error: 'Já existe um comando com esse id.' };

    const shell = (req.shell as ExecShell) || 'sh';
    const resolved = await this.ctx.resolveCommandAndArgs('exec', [req.containerId, shell, '-lc', req.command]);
    const binary = resolved.binary;
    const finalArgs = withoutHostShell(resolved.binary, resolved.finalArgs);

    return new Promise<ExecResult>((resolve) => {
      const child = this.spawnFn(binary, finalArgs, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
      this.running.set(runId, child);
      let output = '';
      let bytes = 0;
      let truncated = false;
      let timedOut = false;

      const onData = (d: Buffer | string) => {
        if (truncated) return;
        const text = typeof d === 'string' ? d : d.toString('utf8');
        bytes += Buffer.byteLength(text);
        if (bytes > this.limits.maxBytes) {
          truncated = true;
          const note = `\n[saída cortada em ${Math.round(this.limits.maxBytes / 1024)} KB]\n`;
          output += note;
          onChunk?.(note);
          child.kill();
          return;
        }
        output += text;
        onChunk?.(text);
      };
      child.stdout?.on('data', onData);
      child.stderr?.on('data', onData);

      const timer = setTimeout(() => {
        timedOut = true;
        child.kill();
      }, this.limits.timeoutMs);

      let done = false;
      const finish = (exitCode: number | null, error?: string) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        this.running.delete(runId);
        const cancelled = this.cancelled.delete(runId);
        resolve({
          success: !error && !timedOut && !cancelled && exitCode === 0,
          output,
          exitCode,
          truncated,
          timedOut,
          cancelled,
          ...(error ? { error } : timedOut ? { error: `Passou de ${this.limits.timeoutMs / 1000} s e foi interrompido.` } : {})
        });
      };
      child.on('error', (err) => finish(null, err.message));
      child.on('close', (code) => finish(code));
    });
  }

  cancel(runId: string): boolean {
    const child = this.running.get(runId);
    if (!child) return false;
    this.cancelled.add(runId);
    child.kill();
    return true;
  }

  cancelAll(): void {
    for (const id of [...this.running.keys()]) this.cancel(id);
  }
}

/**
 * Electron: texto livre ou item do catálogo por id. Item destrutivo nunca roda pelo Hub (só copiar).
 * A confirmação do "altera o container" é feita na tela antes de chamar.
 */
export function resolveExecRequest(
  req: { containerId: string; command?: string; shell?: string; suggestionId?: string } | undefined
): ExecRequest | { error: string } {
  if (!req || typeof req !== 'object') return { error: 'Pedido inválido.' };
  if (req.suggestionId) {
    const s = CONTAINER_COMMAND_SUGGESTIONS.find((x) => x.id === req.suggestionId);
    if (!s) return { error: 'Comando do catálogo não encontrado.' };
    if (s.risk === 'destructive') return { error: 'Comando destrutivo: copie e rode você mesmo.' };
    return { containerId: req.containerId, command: s.command, shell: 'sh' };
  }
  return { containerId: req.containerId, command: req.command ?? '', shell: req.shell };
}

/** Servidor HTTP e MCP: só leitura do catálogo, por id; a saída sai mascarada quando o item pede. */
export function resolveReadOnlyExec(containerId: string, suggestionId: unknown): { req: ExecRequest; mask: boolean } | { error: string } {
  const s = typeof suggestionId === 'string' ? readOnlySuggestionById(suggestionId) : undefined;
  if (!s) return { error: 'Só comandos de leitura do catálogo, por id.' };
  return { req: { containerId, command: s.command, shell: 'sh' }, mask: !!s.maskOutput };
}
