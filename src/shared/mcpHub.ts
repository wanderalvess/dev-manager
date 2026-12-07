/** Servidores MCP que o Hub consome como cliente (Jira, Zephyr…). Tipos e utilidades puras, sem Node/Electron. */

export type McpTransportKind = 'http' | 'sse' | 'stdio';

export interface McpServerConfig {
  id: string;
  name: string;
  transport: McpTransportKind;
  /** http/sse */
  url?: string;
  /** http/sse: cabeçalhos extras, ex.: Authorization. Os valores são segredos. */
  headers?: Record<string, string>;
  /** stdio */
  command?: string;
  args?: string[];
  cwd?: string;
  /** stdio: variáveis de ambiente do processo. Os valores são segredos. */
  env?: Record<string, string>;
  enabled: boolean;
  /** Arquivo de onde foi importado (vazio = cadastro manual). */
  origin?: string;
}

/** O que a tela recebe: nunca os valores de cabeçalho/env, só os nomes. */
export interface McpServerView extends Omit<McpServerConfig, 'headers' | 'env'> {
  headerNames: string[];
  envNames: string[];
}

export interface McpToolInfo {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
}

export interface McpToolsResult {
  success: boolean;
  tools: McpToolInfo[];
  error?: string;
}

export interface McpCallResult {
  success: boolean;
  /** Texto devolvido pela tool (blocos de texto concatenados). */
  text: string;
  isError?: boolean;
  error?: string;
}

/** Pedido de confirmação que o servidor MCP faz ao usuário (elicitação). */
export interface McpElicitationRequest {
  requestId: string;
  serverId: string;
  serverName: string;
  message: string;
}

export const MCP_ELICITATION_EVENT = 'qa-mcp:elicitation';

const MASK = '••••••';
export const MCP_SECRET_PLACEHOLDER = MASK;

export function toServerView(server: McpServerConfig): McpServerView {
  const { headers, env, ...rest } = server;
  return { ...rest, headerNames: Object.keys(headers ?? {}), envNames: Object.keys(env ?? {}) };
}

/** Quem tem o nome de uma tool de criar issue, buscar issue ou comentar, sem depender do nome exato de cada MCP. */
export type JiraToolRole = 'createIssue' | 'getIssue' | 'addComment' | 'searchIssues';

const ROLE_PATTERNS: Record<JiraToolRole, RegExp[]> = {
  createIssue: [/create[_-]?issue$/i, /issue[_-]?create/i, /create[_-]?(bug|ticket)/i],
  getIssue: [/(^|_)get[_-]?issue$/i, /issue[_-]?get/i, /(^|_)get[_-]?ticket/i],
  addComment: [/add[_-]?comment/i, /comment[_-]?(add|create)/i, /create[_-]?comment/i],
  searchIssues: [/search[_-]?issues?/i, /(^|_)jql/i]
};

export function pickToolByRole(tools: readonly McpToolInfo[], role: JiraToolRole): McpToolInfo | undefined {
  for (const pattern of ROLE_PATTERNS[role]) {
    const hit = tools.find((t) => pattern.test(t.name));
    if (hit) return hit;
  }
  return undefined;
}

/** Nomes das propriedades do schema de entrada de uma tool (para montar os argumentos pelo que ela aceita). */
export function schemaProperties(tool: McpToolInfo): Record<string, { type?: string; description?: string; enum?: unknown[] }> {
  const props = (tool.inputSchema as { properties?: Record<string, never> } | undefined)?.properties;
  return (props ?? {}) as Record<string, { type?: string; description?: string; enum?: unknown[] }>;
}

/** Primeiro nome de propriedade existente no schema entre os candidatos. */
export function firstProp(tool: McpToolInfo, candidates: readonly string[]): string | undefined {
  const props = schemaProperties(tool);
  return candidates.find((c) => c in props);
}

export function isValidMcpServer(s: Partial<McpServerConfig>): string | null {
  if (!s.name?.trim()) return 'Informe um nome.';
  if (s.transport === 'stdio') return s.command?.trim() ? null : 'Informe o comando.';
  if (s.transport === 'http' || s.transport === 'sse') {
    try {
      const u = new URL((s.url ?? '').trim());
      return u.protocol === 'http:' || u.protocol === 'https:' ? null : 'A URL precisa ser http ou https.';
    } catch {
      return 'URL inválida.';
    }
  }
  return 'Tipo de servidor inválido.';
}

/** De onde veio o servidor (arquivo importado), para a tela mostrar e não confundir com cadastro manual. */
export interface McpImportCandidate {
  path: string;
  label: string;
  servers: number;
}

/**
 * Lê um mcp.json no formato do VS Code (`servers`) ou do Claude (`mcpServers`).
 * Só importa o que o Hub consegue usar: URL (http/sse) ou comando (stdio). Ids são provisórios: quem salva atribui.
 */
export function parseMcpConfigFile(raw: unknown, origin: string): McpServerConfig[] {
  const root = (raw ?? {}) as Record<string, unknown>;
  const list = (root.servers ?? root.mcpServers) as Record<string, Record<string, unknown>> | undefined;
  if (!list || typeof list !== 'object') return [];
  const strMap = (v: unknown): Record<string, string> | undefined => {
    if (!v || typeof v !== 'object') return undefined;
    const out: Record<string, string> = {};
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) if (typeof val === 'string') out[k] = val;
    return Object.keys(out).length ? out : undefined;
  };
  const out: McpServerConfig[] = [];
  for (const [name, s] of Object.entries(list)) {
    if (!s || typeof s !== 'object') continue;
    const url = typeof s.url === 'string' ? s.url.trim() : '';
    const command = typeof s.command === 'string' ? s.command.trim() : '';
    const base = { id: '', name, origin, enabled: true };
    if (url) {
      const requestInit = s.requestInit as { headers?: unknown } | undefined;
      const headers = { ...(strMap(s.headers) ?? {}), ...(strMap(requestInit?.headers) ?? {}) };
      out.push({ ...base, transport: s.type === 'sse' ? 'sse' : 'http', url, headers: Object.keys(headers).length ? headers : undefined });
    } else if (command) {
      const args = Array.isArray(s.args) ? s.args.filter((a): a is string => typeof a === 'string') : [];
      out.push({ ...base, transport: 'stdio', command, args, cwd: typeof s.cwd === 'string' ? s.cwd : undefined, env: strMap(s.env) });
    }
  }
  return out;
}
