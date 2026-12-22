import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { SSEClientTransport } from '@modelcontextprotocol/sdk/client/sse.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { ElicitRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import {
  MCP_SECRET_PLACEHOLDER,
  parseMcpConfigFile,
  type McpImportCandidate,
  isValidMcpServer,
  toServerView,
  type McpCallResult,
  type McpServerConfig,
  type McpServerView,
  type McpToolsResult
} from '../../../shared/mcpHub';
import { parseElicitationFields, type McpElicitationAnswer, type McpElicitationRequest } from '../../../shared/mcpElicitation';
import { decryptSecret, encryptSecret } from '../../utils/secretsCrypto';

const CONNECT_TIMEOUT_MS = 20_000;
const CALL_TIMEOUT_MS = 120_000;
/** Dá tempo ao usuário de ler e responder o diálogo de confirmação que o servidor MCP abre. */
const ELICIT_TIMEOUT_MS = 4 * 60_000;

/** `signal` dispara quando o pedido deixa de valer (servidor desistiu ou tempo esgotado): a tela deve fechar o diálogo. */
export type ElicitationAsker = (request: McpElicitationRequest, signal: AbortSignal) => Promise<McpElicitationAnswer>;

interface Live {
  client: Client;
  signature: string;
}

const mapValues = (src: Record<string, string> | undefined, fn: (v: string) => string | undefined): Record<string, string> | undefined => {
  if (!src) return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(src)) {
    const r = fn(v);
    if (r !== undefined) out[k] = r;
  }
  return out;
};

/**
 * Cliente MCP do Hub: guarda os servidores cadastrados (segredos criptografados em repouso),
 * conecta sob demanda e chama as tools. A tela nunca recebe os valores de cabeçalho/env.
 */
export class McpClientService {
  private live = new Map<string, Live>();
  private asker?: ElicitationAsker;
  /** Chamadas em andamento por servidor: quando a última termina, uma confirmação ainda aberta não vale mais. */
  private calls = new Map<string, { count: number; done: AbortController }>();

  constructor(private readonly file: string) {}

  /** Quem mostra ao usuário o diálogo de confirmação que um servidor pediu. Sem isso, a elicitação é recusada. */
  setElicitationAsker(asker: ElicitationAsker): void {
    this.asker = asker;
  }

  private dir(): string {
    return path.dirname(this.file);
  }

  private readAll(): McpServerConfig[] {
    try {
      const raw = JSON.parse(fs.readFileSync(this.file, 'utf-8')) as McpServerConfig[];
      if (!Array.isArray(raw)) return [];
      return raw.map((s) => ({
        ...s,
        headers: mapValues(s.headers, (v) => decryptSecret(v, this.dir())),
        env: mapValues(s.env, (v) => decryptSecret(v, this.dir()))
      }));
    } catch {
      return [];
    }
  }

  private writeAll(servers: McpServerConfig[]): void {
    const forDisk = servers.map((s) => ({
      ...s,
      headers: mapValues(s.headers, (v) => encryptSecret(v, this.dir())),
      env: mapValues(s.env, (v) => encryptSecret(v, this.dir()))
    }));
    fs.mkdirSync(this.dir(), { recursive: true });
    const tmp = `${this.file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(forDisk, null, 2), 'utf-8');
    fs.renameSync(tmp, this.file);
  }

  /** Arquivos mcp.json comuns na máquina (VS Code, Claude, Copilot CLI). Só os que existem e têm servidor aparecem. */
  detectImportCandidates(home: string, appData: string): McpImportCandidate[] {
    const files: { path: string; label: string }[] = [
      { path: path.join(appData, 'Code', 'User', 'mcp.json'), label: 'VS Code (perfil do usuário)' },
      { path: path.join(appData, 'Code - Insiders', 'User', 'mcp.json'), label: 'VS Code Insiders' },
      { path: path.join(home, '.mcp.json'), label: '.mcp.json (Claude)' },
      { path: path.join(home, '.claude.json'), label: '.claude.json (Claude)' },
      { path: path.join(home, '.copilot', 'mcp-config.json'), label: 'Copilot CLI' }
    ];
    const out: McpImportCandidate[] = [];
    for (const f of files) {
      if (!fs.existsSync(f.path)) continue;
      const count = this.readMcpFile(f.path).length;
      if (count > 0) out.push({ path: f.path, label: f.label, servers: count });
    }
    return out;
  }

  private readMcpFile(file: string): McpServerConfig[] {
    try {
      return parseMcpConfigFile(JSON.parse(fs.readFileSync(file, 'utf-8')), file);
    } catch {
      return [];
    }
  }

  /** Copia os servidores de um mcp.json para o Hub. Mesmo nome e mesma origem é atualizado, não duplicado. */
  importFile(file: string): McpServerView[] {
    const parsed = this.readMcpFile(file);
    if (parsed.length === 0) throw new Error('Nenhum servidor com URL ou comando encontrado nesse arquivo.');
    const all = this.readAll();
    for (const p of parsed) {
      const i = all.findIndex((s) => s.name === p.name && s.origin === file);
      const next = { ...p, id: i >= 0 ? all[i].id : crypto.randomUUID() };
      if (i >= 0) all[i] = next;
      else all.push(next);
    }
    this.writeAll(all);
    return this.list();
  }

  /** Config completa (com segredos, em memória) dos servidores pedidos, para repassar ao Copilot CLI. Nunca vai para a tela. */
  configsFor(ids: readonly string[]): McpServerConfig[] {
    const wanted = new Set(ids);
    return this.readAll().filter((s) => wanted.has(s.id) && s.enabled);
  }

  list(): McpServerView[] {
    return this.readAll().map(toServerView);
  }

  /** Salva (cria ou atualiza). Valor igual ao marcador mantém o segredo já salvo para aquele nome. */
  async save(input: McpServerConfig): Promise<McpServerView[]> {
    const problem = isValidMcpServer(input);
    if (problem) throw new Error(problem);
    const all = this.readAll();
    const old = all.find((s) => s.id === input.id);
    const merged: McpServerConfig = { ...input, id: input.id || crypto.randomUUID(), name: input.name.trim(), url: input.url?.trim() };
    // O formulário não mostra origem nem pasta de trabalho: sem valor enviado, vale o que já estava salvo.
    merged.origin = input.origin ?? old?.origin;
    merged.cwd = input.transport === 'stdio' ? (input.cwd ?? old?.cwd) : undefined;
    // Só o marcador veio no valor: mantém o segredo já salvo para aquele nome.
    for (const field of ['headers', 'env'] as const) {
      const sent = input[field];
      if (!sent) continue;
      merged[field] = Object.fromEntries(Object.entries(sent).map(([k, v]) => [k, v === MCP_SECRET_PLACEHOLDER ? (old?.[field]?.[k] ?? '') : v]));
    }
    await this.disconnect(merged.id);
    this.writeAll(old ? all.map((s) => (s.id === merged.id ? merged : s)) : [...all, merged]);
    return this.list();
  }

  async remove(id: string): Promise<McpServerView[]> {
    await this.disconnect(id);
    this.writeAll(this.readAll().filter((s) => s.id !== id));
    return this.list();
  }

  private async disconnect(id: string): Promise<void> {
    const live = this.live.get(id);
    this.live.delete(id);
    if (live) await live.client.close().catch(() => undefined);
  }

  async closeAll(): Promise<void> {
    await Promise.all([...this.live.keys()].map((id) => this.disconnect(id)));
  }

  private signatureOf(s: McpServerConfig): string {
    return JSON.stringify([s.transport, s.url, s.headers, s.command, s.args, s.cwd, s.env]);
  }

  private async connect(server: McpServerConfig): Promise<Client> {
    const existing = this.live.get(server.id);
    if (existing && existing.signature === this.signatureOf(server)) return existing.client;
    await this.disconnect(server.id);

    const client = new Client({ name: 'hub-manager', version: '1.0.0' }, { capabilities: { elicitation: {} } });
    client.setRequestHandler(ElicitRequestSchema, async (req, extra) => {
      if (!this.asker) return { action: 'decline' as const };
      const signal = AbortSignal.any([extra.signal, AbortSignal.timeout(ELICIT_TIMEOUT_MS), ...(this.calls.has(server.id) ? [this.calls.get(server.id)!.done.signal] : [])]);
      const answer = await this.asker(
        {
          requestId: crypto.randomUUID(),
          serverId: server.id,
          serverName: server.name,
          message: String(req.params.message ?? ''),
          fields: parseElicitationFields('requestedSchema' in req.params ? req.params.requestedSchema : undefined)
        },
        signal
      );
      return answer.action === 'accept' ? { action: 'accept' as const, content: answer.content ?? {} } : { action: answer.action };
    });

    const transport =
      server.transport === 'stdio'
        ? new StdioClientTransport({ command: server.command!, args: server.args ?? [], cwd: server.cwd || undefined, env: { ...(process.env as Record<string, string>), ...(server.env ?? {}) }, stderr: 'ignore' })
        : server.transport === 'sse'
          ? new SSEClientTransport(new URL(server.url!), { requestInit: { headers: server.headers } })
          : new StreamableHTTPClientTransport(new URL(server.url!), { requestInit: { headers: server.headers } });

    await withTimeout(client.connect(transport), CONNECT_TIMEOUT_MS, 'Tempo esgotado ao conectar no servidor MCP.');
    this.live.set(server.id, { client, signature: this.signatureOf(server) });
    return client;
  }

  private find(id: string): McpServerConfig {
    const s = this.readAll().find((x) => x.id === id);
    if (!s) throw new Error('Servidor MCP não encontrado.');
    if (!s.enabled) throw new Error(`O servidor "${s.name}" está desativado.`);
    return s;
  }

  async listTools(id: string): Promise<McpToolsResult> {
    try {
      const client = await this.connect(this.find(id));
      const res = await withTimeout(client.listTools(), CONNECT_TIMEOUT_MS, 'Tempo esgotado ao listar as tools.');
      return { success: true, tools: res.tools.map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema as Record<string, unknown> })) };
    } catch (err) {
      await this.disconnect(id);
      return { success: false, tools: [], error: describe(err) };
    }
  }

  async callTool(id: string, name: string, args: Record<string, unknown>): Promise<McpCallResult> {
    const call = this.calls.get(id) ?? { count: 0, done: new AbortController() };
    call.count += 1;
    this.calls.set(id, call);
    try {
      const client = await this.connect(this.find(id));
      // O SDK desiste em 60 s por padrão: sem este prazo, uma confirmação respondida depois disso publicaria sem o Hub saber.
      const limit = CALL_TIMEOUT_MS + ELICIT_TIMEOUT_MS;
      const res = await withTimeout(client.callTool({ name, arguments: args }, undefined, { timeout: limit }), limit, 'Tempo esgotado aguardando a tool.');
      const blocks = Array.isArray(res.content) ? (res.content as { type: string; text?: string }[]) : [];
      const text = blocks.filter((b) => b.type === 'text').map((b) => b.text ?? '').join('\n');
      return res.isError ? { success: false, isError: true, text, error: text || 'A tool devolveu erro.' } : { success: true, text };
    } catch (err) {
      await this.disconnect(id);
      return { success: false, text: '', error: describe(err) };
    } finally {
      // Não dá para contar só com o cancelamento do servidor: o SDK ignora o do primeiro pedido (id 0).
      call.count -= 1;
      if (call.count === 0) {
        this.calls.delete(id);
        call.done.abort();
      }
    }
  }
}

function withTimeout<T>(p: Promise<T>, ms: number, message: string): Promise<T> {
  let timer: NodeJS.Timeout;
  return Promise.race([p, new Promise<T>((_, reject) => { timer = setTimeout(() => reject(new Error(message)), ms); })]).finally(() => clearTimeout(timer));
}

function describe(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (/ECONNREFUSED|ENOTFOUND|fetch failed/i.test(msg)) return `Não consegui conectar no servidor MCP (${msg}). Confira a URL e a rede/VPN.`;
  if (/401|403|Unauthorized|Forbidden/i.test(msg)) return `O servidor MCP recusou as credenciais (${msg}). Confira o cabeçalho Authorization.`;
  return msg;
}
