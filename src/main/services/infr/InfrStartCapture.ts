import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import {
  captureFileName,
  capturesToPrune,
  captureLogsCommand,
  filterCaptureChunk,
  newCaptureState,
  resumeCapture,
  type CaptureState,
  type StartCaptureInfo
} from '../../../shared/infrStartCapture';

/** Uma conexão `docker logs -f` aberta: entrega pedaços de texto, avisa quando termina e pode ser encerrada. */
export interface LogStream {
  onData(cb: (chunk: string) => void): void;
  onClose(cb: () => void): void;
  kill(): void;
}

export interface CaptureDeps {
  /** Pasta onde ficam os arquivos de captura */
  dir: () => string;
  /** Abre o `docker logs -f` de um container na distro */
  open: (distro: string, container: string, since: string) => LogStream | undefined;
  sleep: (ms: number) => Promise<void>;
  now: () => Date;
  /** Espera antes de reconectar um container cujo log terminou */
  reconnectMs?: number;
}

/**
 * Grava o log da subida de um ambiente enquanto o Hub o sobe. O `docker logs -f` termina quando o container para, então
 * cada container é seguido num laço que reconecta com `--since` até a sessão terminar. O arquivo vai sem DEBUG/TRACE e já
 * mascarado (infrStartCapture), com limite de tamanho e poda dos antigos.
 */
export class InfrStartCapture {
  constructor(private readonly d: CaptureDeps) {}

  /** As dependências de verdade: wsl.exe com o docker da distro. */
  public static withDefaults(dir: () => string): InfrStartCapture {
    return new InfrStartCapture({
      dir,
      sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
      now: () => new Date(),
      open: (distro, container, since) => {
        const command = captureLogsCommand(container, since);
        if (!command) return undefined;
        const child = spawn('wsl.exe', ['-d', distro, '--', 'bash', '-c', command], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
        return {
          onData: (cb) => child.stdout.on('data', (b: Buffer) => cb(b.toString('utf8'))),
          onClose: (cb) => {
            child.on('close', cb);
            child.on('error', cb);
          },
          kill: () => {
            try {
              child.kill();
            } catch {
              /* já terminou */
            }
          }
        };
      }
    });
  }

  /** Abre a sessão de um ambiente; `undefined` se o nome não serve para nome de arquivo ou a pasta não pode ser criada. */
  public begin(distro: string, env: string): CaptureSession | undefined {
    const startedAt = this.d.now();
    const fileName = captureFileName(env, startedAt);
    if (!fileName) return undefined;
    try {
      const dir = path.join(this.d.dir(), 'infr-captures');
      fs.mkdirSync(dir, { recursive: true });
      for (const old of capturesToPrune([...fs.readdirSync(dir), fileName])) {
        try {
          fs.unlinkSync(path.join(dir, old));
        } catch {
          /* arquivo em uso: fica para a próxima poda */
        }
      }
      const file = path.join(dir, fileName);
      fs.writeFileSync(file, `# Log da subida do ambiente ${env}, iniciada em ${startedAt.toISOString()} (sem DEBUG/TRACE, segredos escondidos)\n`);
      return new CaptureSession(this.d, distro, file, startedAt);
    } catch {
      return undefined;
    }
  }
}

export class CaptureSession {
  private active = true;
  private readonly streams = new Set<LogStream>();
  private readonly loops: Promise<void>[] = [];
  private readonly states = new Map<string, CaptureState>();
  private lines = 0;
  private filtered = 0;
  private truncated = false;

  constructor(
    private readonly d: CaptureDeps,
    private readonly distro: string,
    private readonly file: string,
    private readonly startedAt: Date
  ) {}

  /** Passa a seguir o log de um container (chamar antes de iniciá-lo). Repetir o mesmo nome não faz nada. */
  public watch(container: string): void {
    if (!this.active || this.states.has(container)) return;
    this.states.set(container, newCaptureState());
    this.loops.push(this.follow(container, new Date(this.d.now().getTime() - 2000).toISOString().replace(/\.\d+Z$/, 'Z')));
  }

  private append(container: string, text: string): void {
    if (!text) return;
    const prefixed = text
      .split('\n')
      .filter(Boolean)
      .map((l) => `[${container}] ${l}`)
      .join('\n');
    this.lines += prefixed.split('\n').length;
    try {
      fs.appendFileSync(this.file, `${prefixed}\n`);
    } catch {
      /* disco cheio ou arquivo apagado: a subida não deve falhar por causa do registro */
    }
  }

  private async follow(container: string, firstSince: string): Promise<void> {
    let since = firstSince;
    while (this.active) {
      const stream = this.d.open(this.distro, container, since);
      if (!stream) return;
      this.streams.add(stream);
      await new Promise<void>((resolve) => {
        stream.onData((chunk) => {
          const r = filterCaptureChunk(this.states.get(container) ?? newCaptureState(), chunk);
          this.states.set(container, r.state);
          this.append(container, r.text);
        });
        stream.onClose(resolve);
      });
      this.streams.delete(stream);
      const st = this.states.get(container) ?? newCaptureState();
      // O que sobrou sem quebra de linha entra agora, antes de reconectar
      const tail = filterCaptureChunk(st, '', { final: true });
      this.append(container, tail.text);
      this.states.set(container, resumeCapture(tail.state));
      if (!this.active) return;
      if (tail.state.lastSeen) since = tail.state.lastSeen;
      await this.d.sleep(this.d.reconnectMs ?? 2000);
    }
  }

  /** Encerra as conexões, grava o resumo e devolve o que a tela mostra. */
  public async finish(): Promise<StartCaptureInfo> {
    this.active = false;
    for (const s of this.streams) s.kill();
    // Um fluxo que não fecha não pode prender o fim da subida
    await Promise.race([Promise.all(this.loops), this.d.sleep(3000)]);
    for (const s of this.states.values()) {
      this.filtered += s.filtered;
      this.truncated = this.truncated || s.truncated;
    }
    try {
      fs.appendFileSync(
        this.file,
        `# Fim em ${this.d.now().toISOString()}: ${this.lines} linhas gravadas, ${this.filtered} linhas DEBUG/TRACE descartadas${this.truncated ? ', arquivo cortado no limite de tamanho' : ''}\n`
      );
    } catch {
      /* só o rodapé se perdeu */
    }
    return { path: this.file, lines: this.lines, filtered: this.filtered, truncated: this.truncated };
  }
}
