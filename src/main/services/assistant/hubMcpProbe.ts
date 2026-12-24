import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import type { HubMcpEntry } from './hubMcpEntry';

const PROBE_TIMEOUT_MS = 30_000;

/** Inicia o servidor do mesmo jeito que o assistente vai iniciar e conta as ferramentas. */
export async function probeHubMcp(entry: HubMcpEntry): Promise<number> {
  const client = new Client({ name: 'hub-manager-teste', version: '1.0.0' });
  const transport = new StdioClientTransport({
    command: entry.command,
    args: entry.args,
    env: { ...(process.env as Record<string, string>), ...entry.env },
    stderr: 'ignore'
  });
  try {
    await client.connect(transport, { timeout: PROBE_TIMEOUT_MS });
    return (await client.listTools(undefined, { timeout: PROBE_TIMEOUT_MS })).tools.length;
  } finally {
    await client.close().catch(() => undefined);
  }
}
