import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { execFile, spawn } from 'child_process';
import type {
  TerminalServer,
  TerminalServerActionResult,
  TerminalServerImportResult,
  TerminalServerGroup,
  TerminalServerSaveResult,
  TerminalServersState
} from '../../shared/types';
import {
  buildRdpFileContent,
  credentialTarget,
  hasControlChars,
  normalizeServerInput,
  rdpUserName
} from '../../shared/terminalServers';
import { decodeRdpFile, parseRdpFile } from '../../shared/rdpFile';
import type { ConfigService } from './ConfigService';

/** Tempo que a credencial fica no cofre do Windows: o mstsc a lê ao iniciar a conexão. */
const CREDENTIAL_TTL_MS = 30_000;
const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;
/** Um .rdp tem poucas dezenas de linhas; acima disto não é um arquivo de conexão. */
const MAX_RDP_FILE_BYTES = 256 * 1024;

export interface TerminalServerDeps {
  platform: NodeJS.Platform;
  /** Roda um executável com argumentos (sem shell); rejeita se sair com erro. */
  run: (file: string, args: string[]) => Promise<void>;
  /** Abre um programa solto, sem esperar. */
  launch: (file: string, args: string[]) => Promise<void>;
  schedule: (fn: () => void, ms: number) => void;
}

const defaultDeps: TerminalServerDeps = {
  platform: process.platform,
  run: (file, args) =>
    new Promise((resolve, reject) => {
      execFile(file, args, { windowsHide: true, timeout: 10_000 }, (err) => (err ? reject(err) : resolve()));
    }),
  launch: (file, args) =>
    new Promise((resolve, reject) => {
      const child = spawn(file, args, { detached: true, stdio: 'ignore' });
      child.once('error', reject);
      child.once('spawn', () => {
        child.unref();
        resolve();
      });
    }),
  schedule: (fn, ms) => {
    setTimeout(fn, ms).unref();
  }
};

const fail = (error: string): TerminalServerSaveResult => ({ success: false, error });

/**
 * Lista de servidores de Terminal Server em grupos, com login salvo, abertos com um clique no cliente RDP nativo do
 * Windows (mstsc), que cuida da sessão e reconecta sozinho quando o PC volta da suspensão. A senha fica criptografada na
 * config e só vai ao cofre de credenciais do Windows (cmdkey) por 30 segundos, na hora de conectar; nunca entra no .rdp.
 */
export class TerminalServerService {
  private readonly deps: TerminalServerDeps;

  constructor(
    private readonly configService: ConfigService,
    deps: Partial<TerminalServerDeps> = {}
  ) {
    this.deps = { ...defaultDeps, ...deps };
  }

  public getState(): TerminalServersState {
    const settings = this.configService.sanitizeSecrets(this.configService.getSettings());
    return { groups: settings.terminalServerGroups ?? [], servers: settings.terminalServers ?? [] };
  }

  public saveServer(input: Partial<TerminalServer>): TerminalServerSaveResult {
    const parsed = normalizeServerInput(input);
    if (!parsed.ok) return fail(parsed.error);
    const settings = this.configService.getSettings();
    const servers = settings.terminalServers ?? [];
    const groups = settings.terminalServerGroups ?? [];
    const existing = input.id ? servers.find((s) => s.id === input.id) : undefined;
    if (input.id && !existing) return fail('Servidor não encontrado.');

    const server: TerminalServer = {
      ...parsed.server,
      id: existing?.id ?? `rdp-${crypto.randomUUID()}`,
      groupId: parsed.server.groupId && groups.some((g) => g.id === parsed.server.groupId) ? parsed.server.groupId : undefined,
      // Senha em branco mantém a salva (a ConfigService reaproveita); `clearPassword` apaga
      hasPassword: input.hasPassword === false ? false : undefined
    };
    const next = existing ? servers.map((s) => (s.id === existing.id ? server : s)) : [...servers, server];
    this.configService.saveSettings({ terminalServers: next });
    const state = this.getState();
    return { success: true, state, server: state.servers.find((s) => s.id === server.id) };
  }

  public deleteServer(id: string): TerminalServerSaveResult {
    const settings = this.configService.getSettings();
    const servers = settings.terminalServers ?? [];
    if (!servers.some((s) => s.id === id)) return fail('Servidor não encontrado.');
    this.configService.saveSettings({ terminalServers: servers.filter((s) => s.id !== id) });
    return { success: true, state: this.getState() };
  }

  public saveGroup(input: { id?: string; name: string }): TerminalServerSaveResult {
    const name = (input.name ?? '').trim();
    if (!name || name.length > 80 || hasControlChars(name)) return fail('Informe o nome do grupo (até 80 caracteres).');
    const groups = this.configService.getSettings().terminalServerGroups ?? [];
    if (groups.some((g) => g.id !== input.id && g.name.toLowerCase() === name.toLowerCase())) return fail('Já existe um grupo com esse nome.');
    let next: TerminalServerGroup[];
    if (input.id) {
      if (!groups.some((g) => g.id === input.id)) return fail('Grupo não encontrado.');
      next = groups.map((g) => (g.id === input.id ? { ...g, name } : g));
    } else {
      next = [...groups, { id: `grp-${crypto.randomUUID()}`, name }];
    }
    this.configService.saveSettings({ terminalServerGroups: next });
    return { success: true, state: this.getState() };
  }

  /** Apagar o grupo não apaga os servidores: eles passam para "Sem grupo". */
  public deleteGroup(id: string): TerminalServerSaveResult {
    const settings = this.configService.getSettings();
    const groups = settings.terminalServerGroups ?? [];
    if (!groups.some((g) => g.id === id)) return fail('Grupo não encontrado.');
    const servers = (settings.terminalServers ?? []).map((s) => (s.groupId === id ? { ...s, groupId: undefined } : s));
    this.configService.saveSettings({ terminalServerGroups: groups.filter((g) => g.id !== id), terminalServers: servers });
    return { success: true, state: this.getState() };
  }

  /** Lê um arquivo .rdp e devolve os campos para a tela conferir e salvar; nada é gravado aqui. */
  public importRdpFile(file: string): TerminalServerImportResult {
    try {
      if (fs.statSync(file).size > MAX_RDP_FILE_BYTES) return { success: false, error: 'O arquivo é grande demais para ser um .rdp.' };
      const server = parseRdpFile(decodeRdpFile(fs.readFileSync(file)), path.basename(file, path.extname(file)));
      if (!server.host) return { success: false, error: 'O arquivo não traz o endereço do servidor (linha "full address").' };
      return { success: true, server };
    } catch (err) {
      return { success: false, error: `Não consegui ler o arquivo: ${err instanceof Error ? err.message : String(err)}` };
    }
  }

  /** Nome sugerido para o .rdp exportado (o nome do servidor é texto livre). */
  public rdpFileName(id: string): string | null {
    const server = (this.configService.getSettings().terminalServers ?? []).find((s) => s.id === id);
    if (!server) return null;
    const base = server.name.replace(/[<>:"/\\|?*]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
    return `${base && !hasControlChars(base) ? base : 'servidor'}.rdp`;
  }

  /** Grava o .rdp do servidor no caminho escolhido. A senha nunca vai para o arquivo. */
  public exportRdpFile(id: string, file: string): TerminalServerActionResult {
    const server = (this.configService.getSettings().terminalServers ?? []).find((s) => s.id === id);
    if (!server) return { success: false, error: 'Servidor não encontrado.' };
    const checked = normalizeServerInput(server);
    if (!checked.ok) return { success: false, error: checked.error };
    try {
      fs.writeFileSync(file, buildRdpFileContent({ ...checked.server, id: server.id }), 'utf-8');
      return { success: true, message: `Arquivo salvo em ${file}. A senha não vai no arquivo.` };
    } catch (err) {
      return { success: false, error: `Não consegui gravar o arquivo: ${err instanceof Error ? err.message : String(err)}` };
    }
  }

  public async connect(id: string): Promise<TerminalServerActionResult> {
    if (this.deps.platform !== 'win32') return { success: false, error: 'Abrir o Terminal Server só funciona no Windows.' };
    const server = (this.configService.getSettings().terminalServers ?? []).find((s) => s.id === id);
    if (!server || !SAFE_ID.test(server.id)) return { success: false, error: 'Servidor não encontrado.' };
    // Revalida o que veio do disco: um config.json editado à mão não pode virar argumento nem linha de .rdp
    const checked = normalizeServerInput(server);
    if (!checked.ok) return { success: false, error: checked.error };

    const dir = path.join(path.dirname(this.configService.getConfigFilePath()), 'rdp');
    const rdpPath = path.join(dir, `${server.id}.rdp`);
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(rdpPath, buildRdpFileContent({ ...server, ...checked.server, id: server.id }), 'utf-8');
    } catch (err) {
      return { success: false, error: `Não consegui gravar o arquivo de conexão: ${err instanceof Error ? err.message : String(err)}` };
    }

    const user = rdpUserName(checked.server);
    const target = credentialTarget(checked.server);
    const storeCredential = Boolean(user && checked.server.password);
    try {
      if (storeCredential) {
        await this.deps.run('cmdkey', [`/generic:${target}`, `/user:${user}`, `/pass:${checked.server.password}`]);
      }
      await this.deps.launch('mstsc.exe', [rdpPath]);
    } catch (err) {
      if (storeCredential) void this.deps.run('cmdkey', [`/delete:${target}`]).catch(() => undefined);
      return { success: false, error: `Não consegui abrir o Terminal Server: ${err instanceof Error ? err.message : String(err)}` };
    }
    if (storeCredential) this.deps.schedule(() => void this.deps.run('cmdkey', [`/delete:${target}`]).catch(() => undefined), CREDENTIAL_TTL_MS);
    return {
      success: true,
      message: storeCredential ? `Abrindo ${server.name} com o login salvo.` : `Abrindo ${server.name}; o Windows vai pedir o login.`
    };
  }
}
