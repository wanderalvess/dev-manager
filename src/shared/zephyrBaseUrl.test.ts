import { describe, expect, it } from 'vitest';
import { resolveZephyrApiBase } from './zephyrBaseUrl';

const API = 'https://jira.exemplo.com/rest/atm/1.0';

describe('resolveZephyrApiBase', () => {
  it.each([
    'https://jira.exemplo.com',
    ' https://jira.exemplo.com/ ',
    'https://jira.exemplo.com/secure/Tests.jspa#/testCycle/WIN-C448',
    'https://jira.exemplo.com/browse/WIN-1',
    'https://jira.exemplo.com/rest/api/2',
    'https://jira.exemplo.com/rest/tests/1.0',
    'https://jira.exemplo.com/rest/atm/1.0/',
    'https://jira.exemplo.com/rest/atm/1.0/testcase'
  ])('%s vira o endereço da API', (input) => {
    expect(resolveZephyrApiBase(input)).toBe(API);
  });

  it('mantém o caminho da instalação', () => {
    expect(resolveZephyrApiBase('https://exemplo.com/jira/secure/Dashboard.jspa')).toBe('https://exemplo.com/jira/rest/atm/1.0');
    expect(resolveZephyrApiBase('https://exemplo.com/jira')).toBe('https://exemplo.com/jira/rest/atm/1.0');
  });

  it('nuvem e texto que não é URL ficam como estão', () => {
    expect(resolveZephyrApiBase('https://api.zephyrscale.smartbear.com/v2/')).toBe('https://api.zephyrscale.smartbear.com/v2');
    expect(resolveZephyrApiBase('jira')).toBe('jira');
  });
});
