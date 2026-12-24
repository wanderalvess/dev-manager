import { parse } from 'jsonc-parser';
import { describe, expect, it } from 'vitest';
import { buildHubEntry, inspectConfig, upsertHubEntry } from './hubMcpEntry';

const EXE = 'C:\\Apps\\Hub Manager\\Hub Manager.exe';
const SCRIPT = 'C:\\Apps\\Hub Manager\\resources\\app.asar\\dist-mcp\\dev-manager-mcp.mjs';
const entry = buildHubEntry(EXE, SCRIPT, false);

describe('upsertHubEntry', () => {
  it('cria o arquivo do zero', () => {
    expect(parse(upsertHubEntry('', 'servers', entry))).toEqual({ servers: { 'hub-manager': entry } });
  });
  it('mantém comentários, outros servidores e quebras de linha', () => {
    const text = '{\r\n\t// meus servidores\r\n\t"servers": {\r\n\t\t"jira": { "url": "https://m/mcp" }, // do time\r\n\t},\r\n\t"inputs": []\r\n}\r\n';
    const out = upsertHubEntry(text, 'servers', entry);
    expect(out).toContain('// meus servidores');
    expect(out).toContain('// do time');
    expect(out.replace(/\r\n/g, '')).not.toContain('\n');
    const root = parse(out, [], { allowTrailingComma: true });
    expect(root.servers.jira).toEqual({ url: 'https://m/mcp' });
    expect(root.servers['hub-manager']).toEqual(entry);
    expect(root.inputs).toEqual([]);
  });
  it('substitui o registro antigo por inteiro, sem sobrar cwd', () => {
    const old = JSON.stringify({ servers: { 'hub-manager': { command: 'npx.cmd', args: ['tsx', 'x'], cwd: 'C:/x' } } }, null, 2);
    expect(parse(upsertHubEntry(old, 'servers', entry)).servers['hub-manager']).toEqual(entry);
  });
  it('recusa arquivo quebrado', () => {
    expect(() => upsertHubEntry('{ "servers": {', 'servers', entry)).toThrow('erro de JSON');
    expect(() => upsertHubEntry('{ "servers": [] }', 'servers', entry)).toThrow('erro de JSON');
  });
});

describe('inspectConfig', () => {
  const file = (server: unknown, extra = {}) => JSON.stringify({ servers: { 'hub-manager': server, ...extra } });
  it('reconhece ausente, conectado e somente leitura', () => {
    expect(inspectConfig('', 'servers', entry).status).toBe('absent');
    expect(inspectConfig(file(entry), 'servers', entry)).toMatchObject({ status: 'connected', readOnly: false });
    expect(inspectConfig(file(buildHubEntry(EXE.toLowerCase(), SCRIPT, true)), 'servers', entry)).toMatchObject({ status: 'connected', readOnly: true });
  });
  it('aponta registro de outra instalação e arquivo ilegível', () => {
    expect(inspectConfig(file({ command: 'cmd', args: ['/c', 'x'] }), 'servers', entry).status).toBe('different');
    expect(inspectConfig('{', 'servers', entry).status).toBe('unreadable');
  });
  it('acha o Hub registrado com outro nome', () => {
    const extra = { 'dev-manager': { command: 'cmd', args: ['/c', 'C:\\x\\dev-manager-mcp.cmd'] }, fonte: { command: 'npx', args: ['tsx', 'C:/p/winthor-dev-manager/src/mcp/index.ts'] }, jira: { url: 'https://m' } };
    expect(inspectConfig(file(entry, extra), 'servers', entry).duplicates).toEqual(['dev-manager', 'fonte']);
  });
});
