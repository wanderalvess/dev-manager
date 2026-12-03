import { describe, expect, it } from 'vitest';
import { buildIntegrationEnvValues } from './tautEnvCredentials';

const settings = {
  integrationCredentials: {
    jira: { baseUrl: 'https://jira.x', token: 'jt', email: 'a@b.com' },
    zephyr: { baseUrl: 'https://z.x', token: 'zt' }
  }
};

describe('buildIntegrationEnvValues', () => {
  it('só preenche variáveis que já existem no .env', () => {
    expect(buildIntegrationEnvValues(settings, ['JIRA_TOKEN', 'ZEPHYR_API_TOKEN', 'ORACLE_USER'])).toEqual({
      JIRA_TOKEN: 'jt',
      ZEPHYR_API_TOKEN: 'zt'
    });
  });
  it('sem cadastro ou sem variáveis, não grava nada', () => {
    expect(buildIntegrationEnvValues({}, ['JIRA_TOKEN'])).toEqual({});
    expect(buildIntegrationEnvValues(settings, ['ORACLE_USER'])).toEqual({});
  });
});
