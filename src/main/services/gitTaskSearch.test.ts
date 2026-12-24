import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppSettings } from '../../shared/types';
import { searchGitTasks } from './gitTaskSearch';

const mockHttp = vi.fn();
vi.mock('../utils/httpRequest', () => ({ httpRequest: (...args: any[]) => mockHttp(...args) }));

const withJira = {
  jiraSources: [{ id: 'j', name: 'Jira', baseUrl: 'https://jira.test/', authToken: 'x', enabled: true }]
} as unknown as AppSettings;
const target = { org: 'org', project: 'proj' };
const reply = (status: number, body: unknown = {}) => ({ ok: status < 300, status, text: async () => JSON.stringify(body) });

describe('searchGitTasks', () => {
  beforeEach(() => {
    mockHttp.mockReset();
  });

  it('diz quais fontes não estão configuradas', async () => {
    expect(await searchGitTasks({} as AppSettings, target)).toEqual({
      tasks: [],
      warnings: [
        { source: 'jira', kind: 'not-configured' },
        { source: 'azure', kind: 'not-configured' }
      ]
    });
    expect(mockHttp).not.toHaveBeenCalled();
  });

  it('não cobra o Azure em repositório que não é do Azure', async () => {
    const { warnings } = await searchGitTasks({} as AppSettings, null);
    expect(warnings).toEqual([{ source: 'jira', kind: 'not-configured' }]);
  });

  it('busca sem resultado não gera aviso', async () => {
    mockHttp.mockResolvedValue(reply(200, { issues: [] }));
    expect(await searchGitTasks(withJira, null, 'nada')).toEqual({ tasks: [], warnings: [] });
  });

  it('token recusado vira aviso de falha', async () => {
    mockHttp.mockResolvedValue(reply(401));
    const { warnings } = await searchGitTasks(withJira, null);
    expect(warnings).toEqual([{ source: 'jira', kind: 'failed', message: expect.stringContaining('401') }]);
  });

  it('chave que não existe no Jira e item que não existe no Azure são busca vazia', async () => {
    mockHttp.mockResolvedValue(reply(400));
    expect((await searchGitTasks(withJira, null, 'PROJ-9')).warnings).toEqual([]);

    mockHttp.mockResolvedValue(reply(404));
    const { warnings } = await searchGitTasks({ azureDevOpsToken: 't' } as AppSettings, target, '123');
    expect(warnings.filter((w) => w.source === 'azure')).toEqual([]);
  });

  it('uma fonte com falha não esconde o que a outra achou', async () => {
    mockHttp.mockImplementation(async (url: string) => {
      if (url.includes('jira.test')) throw new Error('sem rede');
      return url.includes('/wiql') ? reply(200, { workItems: [{ id: 7 }] }) : reply(200, { value: [{ id: 7, fields: { 'System.Title': 'Tela' } }] });
    });
    const res = await searchGitTasks({ ...withJira, azureDevOpsToken: 't' }, target);
    expect(res.tasks.map((t) => t.id)).toEqual(['7']);
    expect(res.warnings).toEqual([{ source: 'jira', kind: 'failed', message: 'sem rede' }]);
  });
});
