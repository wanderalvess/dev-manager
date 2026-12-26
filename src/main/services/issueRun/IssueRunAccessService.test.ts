import { describe, it, expect, vi } from 'vitest';
import type { AppSettings } from '../../../shared/types';
import { IssueRunAccessService, type IssueRunAccessDeps } from './IssueRunAccessService';

const SETTINGS = {
  jiraSources: [{ id: '1', name: 'Jira', enabled: true, baseUrl: 'https://jira.exemplo.com', authToken: 'tk' }],
  azureDevOpsToken: 'pat'
} as unknown as AppSettings;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

function make(over: Partial<IssueRunAccessDeps> = {}, settings: AppSettings = SETTINGS) {
  const deps: IssueRunAccessDeps = {
    getSettings: () => settings,
    fetchImpl: vi.fn(async () => json({ displayName: 'Ana' })) as unknown as typeof fetch,
    readZephyrCases: vi.fn(async () => ({})),
    findAzurePipeline: vi.fn(async () => ({ success: true })),
    ...over
  };
  return { service: new IssueRunAccessService(deps), deps };
}

const byId = async (service: IssueRunAccessService) => Object.fromEntries((await service.check('WIN-1')).map((c) => [c.id, c]));

describe('IssueRunAccessService', () => {
  it('confirma os três acessos', async () => {
    const { service, deps } = make();
    const r = await byId(service);
    expect([r.jira.status, r.zephyr.status, r.azure.status]).toEqual(['ok', 'ok', 'ok']);
    expect(r.jira.message).toBe('Conectado como Ana.');
    expect(deps.readZephyrCases).toHaveBeenCalledWith('WIN-1');
  });

  it('sem cadastro marca como não configurado e não chama ninguém', async () => {
    const { service, deps } = make({}, {} as AppSettings);
    const r = await byId(service);
    expect([r.jira.status, r.zephyr.status, r.azure.status]).toEqual(['missing', 'missing', 'missing']);
    expect(deps.fetchImpl).not.toHaveBeenCalled();
    expect(deps.findAzurePipeline).not.toHaveBeenCalled();
  });

  it('token recusado vira falha em cada linha, sem lançar', async () => {
    const { service } = make({
      fetchImpl: (async () => json({}, 401)) as unknown as typeof fetch,
      readZephyrCases: async () => {
        throw new Error('O Zephyr recusou o token (HTTP 401).');
      },
      findAzurePipeline: async () => ({ success: false, error: 'PAT do Azure DevOps inválido ou expirado.' })
    });
    const r = await byId(service);
    expect([r.jira.status, r.zephyr.status, r.azure.status]).toEqual(['fail', 'fail', 'fail']);
    expect(r.jira.message).toContain('401');
    expect(r.azure.message).toBe('PAT do Azure DevOps inválido ou expirado.');
  });

  it('página de login com HTTP 200 não conta como acesso ao Jira', async () => {
    const { service } = make({ fetchImpl: (async () => new Response('<html>login</html>')) as unknown as typeof fetch });
    expect((await byId(service)).jira.status).toBe('fail');
  });
});
