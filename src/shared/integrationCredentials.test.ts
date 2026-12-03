import { describe, expect, it } from 'vitest';
import { buildAuthorization, resolveConfluenceSources, resolveJiraSources } from './integrationCredentials';
import type { JiraSourceConfig } from './types';

const makeSource = (patch: Partial<JiraSourceConfig> = {}): JiraSourceConfig => ({
  id: 's1', name: 'Docs', baseUrl: 'https://jira.exemplo.com', authToken: '', enabled: true, ...patch
});

describe('buildAuthorization', () => {
  it('usa Bearer sem e-mail e Basic com e-mail', () => {
    expect(buildAuthorization('tok')).toBe('Bearer tok');
    expect(buildAuthorization('tok', 'a@b.com')).toBe(`Basic ${Buffer.from('a@b.com:tok').toString('base64')}`);
  });
});

describe('resolveJiraSources', () => {
  const shared = { jira: { baseUrl: 'https://jira.exemplo.com', token: 'shared', email: 'a@b.com' } };

  it('fonte sem token herda o cadastro único', () => {
    const [s] = resolveJiraSources({ jiraSources: [makeSource()], integrationCredentials: shared });
    expect(s.authToken).toBe('shared');
    expect(s.authEmail).toBe('a@b.com');
  });

  it('token próprio da fonte vence o cadastro único', () => {
    const [s] = resolveJiraSources({ jiraSources: [makeSource({ authToken: 'own' })], integrationCredentials: shared });
    expect(s.authToken).toBe('own');
  });

  it('sem fontes, o cadastro único vira uma fonte', () => {
    const list = resolveJiraSources({ integrationCredentials: shared });
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ baseUrl: 'https://jira.exemplo.com', authToken: 'shared', enabled: true });
  });

  it('cadastro sem token não cria nada', () => {
    expect(resolveJiraSources({ integrationCredentials: { jira: { baseUrl: 'https://x', token: '' } } })).toEqual([]);
  });
});

describe('resolveConfluenceSources', () => {
  it('herda token e e-mail quando a fonte não tem', () => {
    const [s] = resolveConfluenceSources({
      confluenceSources: [{ id: 'c', name: 'C', baseUrl: 'https://wiki', authToken: '', enabled: true }],
      integrationCredentials: { confluence: { baseUrl: 'https://wiki', token: 't', email: 'e@x.com' } }
    });
    expect(s).toMatchObject({ authToken: 't', authEmail: 'e@x.com' });
  });
});
