import { describe, expect, it, vi } from 'vitest';
import { JiraIssueVersionsService } from './JiraIssueVersionsService';
import type { AppSettings, JiraSourceConfig } from '../../../shared/types';

const source: JiraSourceConfig = { id: 's1', name: 'Jira', baseUrl: 'https://jira.exemplo.com', authToken: 'segredo', enabled: true };
const settings = (jiraSources: JiraSourceConfig[] = [source]) => () => ({ jiraSources }) as unknown as AppSettings;
const json = (body: unknown, ok = true, status = 200) => ({ ok, status, json: async () => body }) as unknown as Response;

const comment = (body: string, created: string, author = 'Fulana') => ({ body, created, author: { displayName: author } });

function routes(overrides: Record<string, Response> = {}): typeof fetch {
  return vi.fn(async (url: string) => {
    const u = decodeURIComponent(String(url));
    const hit = Object.keys(overrides).find((k) => u.includes(k));
    if (hit) return overrides[hit];
    if (u.includes('/issue/WIN-1?')) {
      return json({
        key: 'WIN-1',
        fields: {
          summary: 'Ajuste na rotina 132',
          status: { name: 'Em andamento' },
          issuetype: { name: 'Issue' },
          description: 'Entrega prevista',
          comment: { comments: [comment('Liberada a #38.0.0.172', '2026-12-10T10:00:00.000+0000')] },
          subtasks: [{ key: 'WIN-2' }, { key: 'WIN-3' }],
          issuelinks: [{ outwardIssue: { key: 'WIN-9' } }, { inwardIssue: { key: 'WIN-2' } }]
        }
      });
    }
    if (u.includes('/search?')) {
      expect(u).toContain('key in (WIN-2,WIN-3,WIN-9)');
      return json({
        issues: [
          { key: 'WIN-2', fields: { summary: 'Codificação', issuetype: { name: 'Sub-task' }, status: { name: 'Concluído' }, comment: { comments: [comment('Corrigida PCSIS132 em 38.0.0.180', '2026-12-12T10:00:00.000+0000', 'Beltrano')] } } },
          { key: 'WIN-3', fields: { summary: 'Bug', issuetype: { name: 'Bug' }, status: { name: 'Aberto' } } },
          { key: 'WIN-9', fields: { summary: 'Outra', issuetype: { name: 'Issue' }, status: { name: 'Aberto' } } }
        ]
      });
    }
    return json({}, false, 404);
  }) as unknown as typeof fetch;
}

describe('JiraIssueVersionsService.search', () => {
  it('recusa entrada que não é chave de issue, sem chamar a rede', async () => {
    const fetchImpl = vi.fn();
    const r = await new JiraIssueVersionsService(settings(), fetchImpl as unknown as typeof fetch).search('12345');
    expect(r).toMatchObject({ success: false, error: 'INVALID_ISSUE' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('sem fonte Jira ativa, avisa que não está configurado', async () => {
    const fetchImpl = vi.fn();
    const r = await new JiraIssueVersionsService(settings([{ ...source, enabled: false }]), fetchImpl as unknown as typeof fetch).search('WIN-1');
    expect(r).toMatchObject({ success: false, configured: false, error: 'JIRA_NOT_CONFIGURED' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('lê a issue, as subtarefas e as vinculadas e lista as versões citadas, da mais recente à mais antiga', async () => {
    const r = await new JiraIssueVersionsService(settings(), routes()).search('https://jira.exemplo.com/browse/win-1');
    expect(r.success).toBe(true);
    expect(r.issue).toMatchObject({ key: 'WIN-1', type: 'Issue', url: 'https://jira.exemplo.com/browse/WIN-1' });
    expect(r.related.map((i) => [i.key, i.relation])).toEqual([['WIN-2', 'subtask'], ['WIN-3', 'subtask'], ['WIN-9', 'link']]);
    expect(r.versions.map((v) => [v.version, v.routine, v.issueKey, v.author])).toEqual([
      // 38.0.0.172 (WIN-1) e 38.0.0.180 (WIN-2) são do mesmo ciclo: fica só a do comentário mais recente
      ['38.0.0.180', '132', 'WIN-2', 'Beltrano']
    ]);
    expect(r.message).toBeUndefined();
  });

  it('versão de issue vinculada volta separada das da issue', async () => {
    const linked = { key: 'WIN-9', fields: { summary: 'Outra', comment: { comments: [comment('PCSIS132 #38.0.0.999', '2026-12-20T10:00:00.000+0000')] } } };
    const r = await new JiraIssueVersionsService(settings(), routes({ '/search?': json({ issues: [linked] }) })).search('WIN-1');
    expect(r.versions.map((v) => v.version)).toEqual(['38.0.0.172']);
    expect(r.otherVersions?.map((v) => [v.version, v.issueKey])).toEqual([['38.0.0.999', 'WIN-9']]);
  });

  it('manda o token pelo cabeçalho e nunca na URL', async () => {
    const fetchImpl = routes();
    await new JiraIssueVersionsService(settings(), fetchImpl).search('WIN-1');
    const calls = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls;
    expect(calls.every(([url]) => !String(url).includes('segredo'))).toBe(true);
    expect(calls[0][1].headers.Authorization).toContain('segredo');
  });

  it('issue sem versão citada explica o porquê', async () => {
    const fetchImpl = routes({
      '/issue/WIN-5?': json({ key: 'WIN-5', fields: { summary: 'Nada', issuetype: { name: 'Issue' }, status: { name: 'Aberto' } } })
    });
    const r = await new JiraIssueVersionsService(settings(), fetchImpl).search('WIN-5');
    expect(r.success).toBe(true);
    expect(r.versions).toEqual([]);
    expect(r.message).toContain('Nenhuma versão citada');
  });

  it('falha ao ler as subtarefas não derruba a busca, mas avisa', async () => {
    const fetchImpl = routes({ '/search?': json({}, false, 500) });
    const r = await new JiraIssueVersionsService(settings(), fetchImpl).search('WIN-1');
    expect(r.success).toBe(true);
    expect(r.versions.map((v) => v.version)).toEqual(['38.0.0.172']);
    expect(r.message).toContain('Não consegui ler as subtarefas');
  });

  it('404 vira "não existe ou sem acesso"; 401 vira recusa do token', async () => {
    const missing = await new JiraIssueVersionsService(settings(), routes({ '/issue/WIN-7?': json({}, false, 404) })).search('WIN-7');
    expect(missing).toMatchObject({ success: false, error: 'ISSUE_NOT_FOUND' });
    const denied = await new JiraIssueVersionsService(settings(), routes({ '/issue/WIN-7?': json({}, false, 401) })).search('WIN-7');
    expect(denied).toMatchObject({ success: false, error: 'JIRA_ERROR' });
    expect(denied.message).toContain('recusou o token');
  });
});
