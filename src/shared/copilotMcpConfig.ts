import type { McpServerConfig } from './mcpHub';

/**
 * Config de servidores MCP no formato que o Copilot CLI aceita em --additional-mcp-config.
 * Validado com o MCP do Zephyr: a tool sai como "<servidor>-<tool>" e fica liberada por "--allow-tool=<servidor>".
 */
export interface CopilotMcpConfig {
  mcpServers: Record<string, Record<string, unknown>>;
}

export function buildCopilotMcpConfig(servers: readonly McpServerConfig[]): CopilotMcpConfig {
  const mcpServers: Record<string, Record<string, unknown>> = {};
  for (const s of servers) {
    if (!s.enabled) continue;
    if (s.transport === 'stdio') {
      mcpServers[s.name] = { type: 'local', command: s.command, args: s.args ?? [], env: s.env ?? {}, ...(s.cwd ? { cwd: s.cwd } : {}), tools: ['*'] };
    } else {
      mcpServers[s.name] = { type: s.transport, url: s.url, headers: s.headers ?? {}, tools: ['*'] };
    }
  }
  return { mcpServers };
}

/** Regra de permissão do Copilot CLI: libera todas as tools de um servidor MCP, sem perguntar. */
export function copilotAllowRules(servers: readonly McpServerConfig[]): string[] {
  return servers.filter((s) => s.enabled).map((s) => `--allow-tool=${s.name}`);
}
