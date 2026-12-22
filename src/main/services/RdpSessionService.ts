import crypto from 'crypto';
import type { RdpBounds, RdpQuickConnectInput, RdpSession, RdpSessionResult, TerminalServer } from '../../shared/types';
import { parseRdpAddress } from '../../shared/rdpFile';
import { DEFAULT_RDP_PORT, normalizeServerInput, rdpAddress } from '../../shared/terminalServers';
import type { ConfigService } from './ConfigService';
import { LineBuffer, boundsCommand, connectCommand, desktopSize, fallbackReason, isNormalEnd, parseHostEvent, simpleCommand } from './rdpHost/protocol';
import type { HostEvent } from './rdpHost/protocol';

const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;
/** Tempo que o auxiliar tem para sair sozinho antes de ser encerrado à força. */
const EXIT_GRACE_MS = 1500;

/** O processo do auxiliar, reduzido ao que o serviço usa (no app é um `child_process`; nos testes, um falso). */
export interface RdpHostProcess {
  write(data: string): void;
  onData(callback: (chunk: Buffer | string) => void): void;
  onExit(callback: () => void): void;
  kill(): void;
}

export interface RdpSessionDeps {
  platform: NodeJS.Platform;
  /** Caminho do RdpHost.exe pronto (compila na primeira vez). */
  ensureBinary: () => Promise<string>;
  spawnHost: (exe: string, args: string[]) => RdpHostProcess;
  /** Handle (HWND) da janela do Hub, dono da janela da sessão; null se não houver janela. */
  getParentHandle: () => string | null;
  emit: (session: RdpSession) => void;
}

interface Live {
  session: RdpSession;
  proc?: RdpHostProcess;
  starting?: Promise<RdpSessionResult>;
  closing: boolean;
}

const fail = (error: string): RdpSessionResult => ({ success: false, error });

/**
 * Sessões RDP embutidas em abas do Hub. Cada sessão é um processo auxiliar (`RdpHost.exe`) que hospeda o controle RDP do
 * Windows numa janela sem borda, dona da janela do Hub e posicionada sobre a área da aba. A senha vai ao auxiliar pelo
 * stdin (Base64) e nunca por argumento de linha de comando nem pelo cofre de credenciais. Uma sessão por servidor.
 */
export class RdpSessionService {
  private readonly live = new Map<string, Live>();
  /** Conexões rápidas (sem cadastro): só em memória, com a senha, até a aba fechar. */
  private readonly quick = new Map<string, TerminalServer>();
  private bounds: RdpBounds | null = null;
  private activeId: string | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly deps: RdpSessionDeps
  ) {}

  public isSupported(): boolean {
    return this.deps.platform === 'win32';
  }

  public list(): RdpSession[] {
    return [...this.live.values()].map((l) => l.session);
  }

  /** Abre a sessão do servidor (ou volta para a que já existe). */
  public async open(serverId: string, bounds: RdpBounds | null): Promise<RdpSessionResult> {
    if (!this.isSupported()) return fail('A sessão embutida só funciona no Windows.');
    const server = this.quick.get(serverId) ?? (this.configService.getSettings().terminalServers ?? []).find((s) => s.id === serverId);
    if (!server || !SAFE_ID.test(server.id)) return fail('Servidor não encontrado.');
    // Revalida o que veio do disco: um config.json editado à mão não pode virar argumento do auxiliar
    const checked = normalizeServerInput(server);
    if (!checked.ok) return fail(checked.error);
    if (bounds) this.bounds = bounds;

    const existing = this.live.get(server.id);
    if (existing?.starting) return existing.starting;
    if (existing?.proc) {
      if (existing.session.status === 'disconnected') this.send(existing, simpleCommand('reconnect'));
      return { success: true, session: existing.session };
    }
    const entry: Live = existing ?? { session: { id: server.id, name: server.name, status: 'starting', ...(this.quick.has(server.id) ? { quick: true } : {}) }, closing: false };
    this.live.set(server.id, entry);
    entry.starting = this.start(entry, { ...server, ...checked.server, id: server.id }).finally(() => {
      entry.starting = undefined;
    });
    return entry.starting;
  }

  /** Abre uma sessão sem cadastrar o servidor. O endereço aceita "servidor:porta" e o usuário, "DOMÍNIO\usuário". */
  public async openQuick(input: RdpQuickConnectInput, bounds: RdpBounds | null): Promise<RdpSessionResult> {
    if (!this.isSupported()) return fail('A sessão embutida só funciona no Windows.');
    const address = parseRdpAddress(String(input?.host ?? ''));
    const checked = normalizeServerInput({
      name: address.host || 'Conexão rápida',
      host: address.host,
      port: address.port,
      username: typeof input?.username === 'string' ? input.username : '',
      password: typeof input?.password === 'string' ? input.password : ''
    });
    if (!checked.ok) return fail(checked.error);
    const id = `quick-${crypto.randomUUID()}`;
    this.quick.set(id, { ...checked.server, id, name: rdpAddress(checked.server) });
    // Se o auxiliar não subir, a aba fica com o motivo e o Reconectar, como nos servidores salvos
    return this.open(id, bounds);
  }

  /** Dados de uma conexão rápida aberta, para salvá-la na lista. */
  public quickServer(id: string): TerminalServer | undefined {
    return this.quick.get(id);
  }

  /** A conexão rápida foi salva na lista: a aba deixa de oferecer o salvar. */
  public markQuickSaved(id: string): void {
    const entry = this.live.get(id);
    if (entry?.session.quick) this.update(entry, { quick: false });
  }

  /** Define qual sessão aparece (as outras ficam escondidas) e onde: pixels físicos da área útil do Hub. */
  public layout(activeId: string | null, bounds: RdpBounds | null): void {
    this.activeId = activeId;
    if (bounds) this.bounds = bounds;
    for (const entry of this.live.values()) {
      if (!entry.proc || !this.bounds) continue;
      this.send(entry, boundsCommand(this.bounds, Boolean(bounds) && entry.session.id === activeId));
    }
  }

  public reconnect(id: string): Promise<RdpSessionResult> {
    const entry = this.live.get(id);
    if (!entry) return Promise.resolve(fail('Sessão não encontrada.'));
    if (!entry.proc) return this.open(id, this.bounds);
    this.update(entry, { status: 'connecting', reason: undefined, reasonCode: undefined, endedNormally: undefined });
    this.send(entry, simpleCommand('reconnect'));
    return Promise.resolve({ success: true, session: entry.session });
  }

  /** Encerra a conexão e deixa a aba aberta, com o botão de reconectar. */
  public disconnect(id: string): RdpSessionResult {
    const entry = this.live.get(id);
    if (!entry) return fail('Sessão não encontrada.');
    this.send(entry, simpleCommand('disconnect'));
    return { success: true, session: entry.session };
  }

  public focus(id: string): void {
    const entry = this.live.get(id);
    if (entry) this.send(entry, simpleCommand('focus'));
  }

  /** Fecha a aba: encerra a sessão e o auxiliar. */
  public close(id: string): RdpSessionResult {
    const entry = this.live.get(id);
    if (!entry) return { success: true };
    entry.closing = true;
    this.live.delete(id);
    this.quick.delete(id);
    if (this.activeId === id) this.activeId = null;
    const proc = entry.proc;
    if (proc) {
      entry.proc = undefined;
      try {
        proc.write(simpleCommand('exit'));
      } catch {
        // o canal já pode ter fechado
      }
      setTimeout(() => proc.kill(), EXIT_GRACE_MS).unref?.();
    }
    return { success: true };
  }

  public closeAll(): void {
    for (const id of [...this.live.keys()]) this.close(id);
  }

  private async start(entry: Live, server: TerminalServer): Promise<RdpSessionResult> {
    this.update(entry, { name: server.name, status: 'starting', reason: undefined, reasonCode: undefined, endedNormally: undefined });
    let proc: RdpHostProcess;
    try {
      const exe = await this.deps.ensureBinary();
      const parent = this.deps.getParentHandle();
      if (!parent) throw new Error('A janela do Hub não está disponível.');
      proc = this.deps.spawnHost(exe, ['--parent', parent]);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.update(entry, { status: 'disconnected', reason: message, endedNormally: false });
      return fail(message);
    }
    if (entry.closing) {
      proc.kill();
      return fail('A aba foi fechada.');
    }
    entry.proc = proc;
    const lines = new LineBuffer();
    proc.onData((chunk) => {
      for (const line of lines.push(chunk)) {
        const event = parseHostEvent(line);
        if (event && entry.proc === proc) this.onHostEvent(entry, event);
      }
    });
    proc.onExit(() => {
      if (entry.proc !== proc) return;
      entry.proc = undefined;
      if (!entry.closing && entry.session.status !== 'disconnected') {
        this.update(entry, { status: 'disconnected', reason: 'O auxiliar da sessão encerrou de forma inesperada.', endedNormally: false });
      }
    });

    if (this.bounds) this.send(entry, boundsCommand(this.bounds, this.activeId === server.id));
    const size = desktopSize(this.bounds);
    this.send(
      entry,
      connectCommand({
        host: server.host,
        port: server.port ?? DEFAULT_RDP_PORT,
        user: server.username ?? '',
        domain: server.domain ?? '',
        password: server.password ?? '',
        width: size.width,
        height: size.height,
        options: server.options
      })
    );
    this.update(entry, { status: 'connecting' });
    return { success: true, session: entry.session };
  }

  private onHostEvent(entry: Live, event: HostEvent): void {
    switch (event.kind) {
      case 'state':
        if (event.state !== 'disconnected') this.update(entry, { status: event.state, reason: undefined, reasonCode: undefined, endedNormally: undefined });
        break;
      case 'disconnected':
        this.update(entry, {
          status: 'disconnected',
          reason: event.text || fallbackReason(event.code),
          reasonCode: event.code,
          endedNormally: isNormalEnd(event.code)
        });
        break;
      case 'error':
        this.update(entry, { status: 'disconnected', reason: event.message || 'Erro na sessão.', endedNormally: false });
        break;
      default:
        break;
    }
  }

  private send(entry: Live, data: string): void {
    try {
      entry.proc?.write(data);
    } catch {
      // o auxiliar pode ter acabado de sair; o onExit trata
    }
  }

  private update(entry: Live, patch: Partial<RdpSession>): void {
    entry.session = { ...entry.session, ...patch };
    this.deps.emit(entry.session);
  }
}
