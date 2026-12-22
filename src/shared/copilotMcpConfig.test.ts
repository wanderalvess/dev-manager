import { describe, expect, it } from 'vitest';
import { buildCopilotMcpConfig, copilotAllowRules } from './copilotMcpConfig';
import type { McpServerConfig } from './mcpHub';

const http: McpServerConfig = { id: '1', name: 'jira', transport: 'http', url: 'https://m/mcp', headers: { Authorization: 'Bearer t' }, enabled: true };
const stdio: McpServerConfig = { id: '2', name: 'zephyr', transport: 'stdio', command: 'node', args: ['a.js'], env: { K: 'v' }, enabled: true };
const off: McpServerConfig = { id: '3', name: 'outro', transport: 'http', url: 'https://o/mcp', enabled: false };

describe('buildCopilotMcpConfig', () => {
  it('converte http e stdio para o formato do Copilot CLI e deixa de fora os desligados', () => {
    const cfg = buildCopilotMcpConfig([http, stdio, off]);
    expect(cfg.mcpServers.jira).toEqual({ type: 'http', url: 'https://m/mcp', headers: { Authorization: 'Bearer t' }, tools: ['*'] });
    expect(cfg.mcpServers.zephyr).toEqual({ type: 'local', command: 'node', args: ['a.js'], env: { K: 'v' }, tools: ['*'] });
    expect(cfg.mcpServers.outro).toBeUndefined();
  });

  it('repassa a pasta de trabalho (cwd) do servidor stdio', () => {
    const cfg = buildCopilotMcpConfig([{ ...stdio, cwd: 'C:\\mcp\\zephyr' }]);
    expect(cfg.mcpServers.zephyr.cwd).toBe('C:\\mcp\\zephyr');
  });

  it('libera cada servidor ligado com --allow-tool=<nome>', () => {
    expect(copilotAllowRules([http, stdio, off])).toEqual(['--allow-tool=jira', '--allow-tool=zephyr']);
  });
});
