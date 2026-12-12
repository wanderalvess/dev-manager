import { afterEach, describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { McpClientService } from './McpClientService';
import { MCP_SECRET_PLACEHOLDER, pickToolByRole } from '../../../shared/mcpHub';

const dirs: string[] = [];
const make = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-'));
  dirs.push(dir);
  return { dir, svc: new McpClientService(path.join(dir, 'mcp-servers.json')) };
};
afterEach(() => dirs.splice(0).forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

describe('McpClientService', () => {
  it('guarda o segredo criptografado e a lista só mostra os nomes', async () => {
    const { dir, svc } = make();
    const views = await svc.save({ id: 's1', name: 'Jira', transport: 'http', url: 'https://mcp.example.com/mcp', headers: { Authorization: 'Bearer segredo-123' }, enabled: true });
    expect(views[0].headerNames).toEqual(['Authorization']);
    expect(JSON.stringify(views)).not.toContain('segredo-123');
    expect(fs.readFileSync(path.join(dir, 'mcp-servers.json'), 'utf-8')).not.toContain('segredo-123');
  });

  it('o marcador mantém o segredo salvo ao editar outros campos', async () => {
    const { svc } = make();
    await svc.save({ id: 's1', name: 'Jira', transport: 'http', url: 'https://a.com/mcp', headers: { Authorization: 'Bearer abc' }, enabled: true });
    await svc.save({ id: 's1', name: 'Jira 2', transport: 'http', url: 'https://a.com/mcp', headers: { Authorization: MCP_SECRET_PLACEHOLDER }, enabled: true });
    const saved = (svc as unknown as { readAll(): { headers?: Record<string, string>; name: string }[] }).readAll()[0];
    expect(saved.name).toBe('Jira 2');
    expect(saved.headers?.Authorization).toBe('Bearer abc');
  });

  it('recusa servidor inválido e remove', async () => {
    const { svc } = make();
    await expect(svc.save({ id: 'x', name: 'A', transport: 'http', url: 'ftp://x', enabled: true })).rejects.toThrow();
    await svc.save({ id: 'ok', name: 'A', transport: 'stdio', command: 'node', enabled: true });
    expect(await svc.remove('ok')).toEqual([]);
  });

  it('acha a tool de criar issue pelo papel', () => {
    expect(pickToolByRole([{ name: 'jira_get_issue' }, { name: 'jira_create_issue' }], 'createIssue')?.name).toBe('jira_create_issue');
    expect(pickToolByRole([{ name: 'foo' }], 'addComment')).toBeUndefined();
  });
});
