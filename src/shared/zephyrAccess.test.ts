import { describe, expect, it } from 'vitest';
import type { AppSettings } from './types';
import { jiraTokenPageUrl, resolveZephyrAccess } from './zephyrAccess';

const JIRA = 'https://jira.exemplo.com';
const API = `${JIRA}/rest/atm/1.0`;
const access = (integrationCredentials: AppSettings['integrationCredentials']) => resolveZephyrAccess({ integrationCredentials } as AppSettings);

describe('jiraTokenPageUrl', () => {
  it('abre a página de tokens do servidor informado', () => {
    const page = '/secure/ViewProfile.jspa?selectedTab=com.atlassian.pats.pats-plugin:jira-user-personal-access-tokens';
    expect(jiraTokenPageUrl(API)).toBe(JIRA + page);
    expect(jiraTokenPageUrl(JIRA)).toBe(JIRA + page);
    expect(jiraTokenPageUrl('https://empresa.atlassian.net')).toBeNull();
    expect(jiraTokenPageUrl('file:///c:/x')).toBeNull();
    expect(jiraTokenPageUrl('')).toBeNull();
  });
});

describe('resolveZephyrAccess', () => {
  it('tenta o token do Zephyr e depois o do Jira do mesmo servidor', () => {
    expect(access({ zephyr: { baseUrl: API, token: 'z' }, jira: { baseUrl: JIRA, token: 'j' } })).toEqual({ base: API, tokens: ['z', 'j'] });
    expect(access({ zephyr: { baseUrl: API, token: 'j' }, jira: { baseUrl: JIRA, token: 'j' } })?.tokens).toEqual(['j']);
  });

  it('sem token ou sem cadastro do Zephyr, usa o do Jira', () => {
    expect(access({ zephyr: { baseUrl: API, token: '' }, jira: { baseUrl: `${JIRA}/`, token: 'j' } })).toEqual({ base: API, tokens: ['j'] });
    expect(access({ jira: { baseUrl: JIRA, token: 'j' } })).toEqual({ base: API, tokens: ['j'] });
  });

  it('nunca manda o token do Jira para outro servidor', () => {
    expect(access({ zephyr: { baseUrl: 'https://api.zephyrscale.smartbear.com/v2', token: 'z' }, jira: { baseUrl: JIRA, token: 'j' } })?.tokens).toEqual(['z']);
    expect(access({ zephyr: { baseUrl: 'http://jira.exemplo.com', token: '' }, jira: { baseUrl: JIRA, token: 'j' } })).toBeNull();
  });

  it('Jira da nuvem não tem o Zephyr no mesmo endereço', () => {
    expect(access({ jira: { baseUrl: 'https://empresa.atlassian.net', token: 'j' } })).toBeNull();
    expect(access(undefined)).toBeNull();
  });
});
