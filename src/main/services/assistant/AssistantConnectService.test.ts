import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AssistantConnectService, type AssistantConnectDeps } from './AssistantConnectService';
import { findClaudeExe } from './claudeCodeCli';

describe('AssistantConnectService', () => {
  let home: string;
  let vscodeFile: string;
  let claudeFile: string;
  const probe = vi.fn(async () => 199);

  const make = (extra: Partial<AssistantConnectDeps> = {}) =>
    new AssistantConnectService({ home, appData: path.join(home, 'Roaming'), localAppData: path.join(home, 'Local'), exe: 'C:\\Hub\\Hub.exe', script: 'C:\\Hub\\mcp.mjs', claude: null, probe, ...extra });

  beforeEach(() => {
    home = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-assist-'));
    fs.mkdirSync(path.join(home, 'Roaming', 'Code', 'User'), { recursive: true });
    vscodeFile = path.join(home, 'Roaming', 'Code', 'User', 'mcp.json');
    claudeFile = path.join(home, '.claude.json');
    probe.mockReset().mockResolvedValue(199);
  });
  afterEach(() => fs.rmSync(home, { recursive: true, force: true }));

  it('lista só os programas instalados', () => {
    expect(make().state().targets.map((t) => [t.id, t.status])).toEqual([['vscode', 'absent']]);
  });

  it('grava com backup, mantendo os outros servidores', async () => {
    const before = '{ "servers": { "jira": { "url": "https://m/mcp" } } }';
    fs.writeFileSync(vscodeFile, before);
    const service = make();
    expect(await service.connect('vscode', true)).toEqual({ success: true, tools: 199 });
    expect(fs.readFileSync(`${vscodeFile}.hub-backup`, 'utf-8')).toBe(before);
    expect(JSON.parse(fs.readFileSync(vscodeFile, 'utf-8')).servers.jira).toEqual({ url: 'https://m/mcp' });
    expect(service.state().targets[0]).toMatchObject({ status: 'connected', readOnly: true });
  });

  it('não grava nada quando o servidor não sobe', async () => {
    probe.mockRejectedValue(new Error('timeout'));
    const res = await make().connect('vscode', false);
    expect(res.success).toBe(false);
    expect(res.error).toContain('nada foi gravado');
    expect(fs.existsSync(vscodeFile)).toBe(false);
  });

  it('não toca em arquivo com erro de JSON', async () => {
    fs.writeFileSync(vscodeFile, '{ "servers": {');
    expect((await make().connect('vscode', false)).error).toContain('erro de JSON');
    expect(fs.readFileSync(vscodeFile, 'utf-8')).toBe('{ "servers": {');
  });

  it('recusa programa ausente e execução que não pode ser registrada', async () => {
    expect((await make().connect('intellij', false)).error).toContain('não foi encontrado');
    const portable = make({ unavailable: 'Só no Setup.' });
    expect(portable.state()).toEqual({ unavailable: 'Só no Setup.', targets: [] });
    expect((await portable.connect('vscode', false)).error).toBe('Só no Setup.');
  });

  it('no Claude Code usa o comando dele e devolve o registro antigo se falhar', async () => {
    const old = { command: 'cmd', args: ['/c', 'antigo'] };
    fs.writeFileSync(claudeFile, JSON.stringify({ mcpServers: { 'hub-manager': old } }));
    const calls: string[][] = [];
    const claude = async (args: string[]) => {
      calls.push(args);
      if (calls.length === 2) throw new Error('recusado');
    };
    expect((await make({ claude }).connect('claude-code', false)).error).toBe('recusado');
    expect(calls.map((c) => c[1])).toEqual(['remove', 'add-json', 'add-json']);
    expect(JSON.parse(calls[2][3])).toEqual(old);
  });
});

describe('findClaudeExe', () => {
  it('procura na pasta padrão e no npm; sem executável, devolve null', () => {
    const npm = path.join('A', 'npm', 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe');
    expect(findClaudeExe({ APPDATA: 'A' }, 'H', (p) => p === npm)).toBe(npm);
    expect(findClaudeExe({}, 'H', () => false)).toBeNull();
  });
});
