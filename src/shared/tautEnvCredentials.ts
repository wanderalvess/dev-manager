import type { AppSettings } from './types';
import { getSharedCredential } from './integrationCredentials';

/** Nomes que o projeto TAUT/Cypress costuma usar. Só são gravados os que já existem no .env: o Hub não inventa variável. */
const ENV_CANDIDATES: Record<'jira' | 'zephyr', { url: string[]; token: string[]; email: string[] }> = {
  jira: {
    url: ['JIRA_BASE_URL', 'JIRA_URL'],
    token: ['JIRA_TOKEN', 'JIRA_API_TOKEN', 'JIRA_PAT'],
    email: ['JIRA_EMAIL', 'JIRA_USER']
  },
  zephyr: {
    url: ['ZEPHYR_BASE_URL', 'ZEPHYR_URL'],
    token: ['ZEPHYR_API_TOKEN', 'ZEPHYR_TOKEN'],
    email: []
  }
};

/** Valores do cadastro único para as variáveis de integração já presentes no .env do projeto. */
export function buildIntegrationEnvValues(
  settings: Pick<AppSettings, 'integrationCredentials'>,
  existingKeys: Iterable<string>
): Record<string, string> {
  const present = new Set(existingKeys);
  const out: Record<string, string> = {};
  for (const service of ['jira', 'zephyr'] as const) {
    const cred = getSharedCredential(settings, service);
    if (!cred) continue;
    const names = ENV_CANDIDATES[service];
    const fill = (keys: string[], value: string | undefined) => {
      const key = keys.find((k) => present.has(k));
      if (key && value) out[key] = value;
    };
    fill(names.url, cred.baseUrl);
    fill(names.token, cred.token);
    fill(names.email, cred.email);
  }
  return out;
}
