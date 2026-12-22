import { afterEach, describe, expect, it, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { McpElicitationAnswer } from '../../../shared/mcpElicitation';
import type { ZephyrPublishInput } from '../../../shared/zephyrCases';
import { McpClientService, type ElicitationAsker } from './McpClientService';
import { ZephyrCasesService } from './ZephyrCasesService';

const FAKE = path.join(__dirname, 'testing', 'fakeZephyrServer.mjs');
const cleanups: (() => Promise<void> | void)[] = [];
afterEach(async () => {
  for (const fn of cleanups.splice(0)) await fn();
});

async function setup(asker?: ElicitationAsker, env?: Record<string, string>) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zephyr-'));
  const mcp = new McpClientService(path.join(dir, 'mcp-servers.json'));
  cleanups.push(async () => {
    await mcp.closeAll();
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  if (asker) mcp.setElicitationAsker(asker);
  await mcp.save({ id: 's', name: 'zephyr', transport: 'stdio', command: process.execPath, args: [FAKE], env, enabled: true });
  return { dir, service: new ZephyrCasesService(mcp, path.join(dir, 'projetos')) };
}

const input: ZephyrPublishInput = {
  serverId: 's', projectKey: 'PROJ', issueKey: 'PROJ-1', folder: '/Vendas', priority: '', customFields: { Jornada: ['Caixa'] },
  cases: [{ id: 'a', name: 'Venda', objective: '', precondition: '', steps: [{ description: 'Abrir', testData: '', expectedResult: 'Abre' }] }]
};
const accept: McpElicitationAnswer = { action: 'accept', content: { autorizacao: 'Sim, li e autorizo' } };

describe('ZephyrCasesService com um servidor MCP de verdade', () => {
  it('reconhece o servidor e carrega o projeto mesmo se uma consulta de apoio falhar', async () => {
    const { dir, service } = await setup();
    expect(await service.servers()).toEqual([{ id: 's', name: 'zephyr', supported: true }]);
    const info = await service.loadProject({ serverId: 's', projectKey: 'PROJ' });
    expect(info).toMatchObject({ caseFields: [{ name: 'Jornada', required: true }], caseDefaults: { Jornada: ['Caixa'] }, priorities: ['Alta'], folders: [] });
    expect(info.warnings).toEqual(['Pastas: Erro no servidor do Zephyr (500)']);
    expect(fs.existsSync(path.join(dir, 'projetos'))).toBe(true);
  }, 30_000);

  it('publica os casos e cria o ciclo depois da autorização', async () => {
    const asker = vi.fn<ElicitationAsker>(async () => accept);
    const { service } = await setup(asker);
    expect((await service.publish(input)).created).toEqual([{ id: 'a', key: 'PROJ-T1', name: 'Venda' }]);
    expect(asker.mock.calls[0][0]).toMatchObject({ serverName: 'zephyr', fields: [{ name: 'autorizacao', kind: 'choice', required: true }] });
    const cycle = await service.createCycle({ serverId: 's', projectKey: 'PROJ', issueKey: 'PROJ-1', name: 'Ciclo', folder: '', caseKeys: ['PROJ-T1'], customFields: {} });
    expect(cycle).toEqual({ key: 'PROJ-C1', warnings: [] });
  }, 30_000);

  it.each<[string, ElicitationAsker | undefined]>([
    ['sem ninguém para perguntar', undefined],
    ['recusado', async () => ({ action: 'decline' })],
    ['fechado', async () => ({ action: 'cancel' })],
    ['"Não autorizo"', async () => ({ action: 'accept', content: { autorizacao: 'Não autorizo' } })]
  ])('não cria nada: %s', async (_label, asker) => {
    const { service } = await setup(asker);
    await expect(service.publish(input)).rejects.toThrow(/Upload cancelado/);
  }, 30_000);

  it('avisa a tela para fechar o diálogo quando o servidor desiste de esperar', async () => {
    const closed = vi.fn();
    const asker: ElicitationAsker = (_req, signal) =>
      new Promise((resolve) => signal.addEventListener('abort', () => { closed(); resolve({ action: 'cancel' }); }));
    const { service } = await setup(asker, { FAKE_CONFIRM_TIMEOUT: '300' });
    await expect(service.publish(input)).rejects.toThrow(/Upload cancelado/);
    await vi.waitFor(() => expect(closed).toHaveBeenCalled());
  }, 30_000);

  it('recusa entrada incompleta e pasta inexistente sem chamar o servidor', async () => {
    const callTool = vi.fn();
    const service = new ZephyrCasesService({ list: () => [], listTools: vi.fn(), callTool }, os.tmpdir());
    await expect(service.publish({ ...input, cases: [] })).rejects.toThrow(/pelo menos um caso/);
    await expect(service.publish({ ...input, workspace: path.join(os.tmpdir(), 'nao-existe-zephyr') })).rejects.toThrow(/não existe/);
    expect(callTool).not.toHaveBeenCalled();
  });

  it('se a conexão cair no envio, manda conferir no Zephyr antes de repetir', async () => {
    const callTool = vi.fn(async () => ({ success: false, text: '', error: 'Connection closed' }));
    const service = new ZephyrCasesService({ list: () => [], listTools: vi.fn(), callTool }, os.tmpdir());
    await expect(service.publish(input)).rejects.toThrow(/Confira no Zephyr/);
  });
});
