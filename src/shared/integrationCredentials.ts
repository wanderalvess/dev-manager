import type { AppSettings, ConfluenceSourceConfig, IntegrationCredentialKey, JiraSourceConfig, SharedCredential } from './types';

const filled = (c: SharedCredential | undefined): c is SharedCredential => !!c?.baseUrl?.trim() && !!c.token?.trim();

/** Credencial compartilhada pronta para uso (URL e token preenchidos), ou null. */
export function getSharedCredential(settings: Pick<AppSettings, 'integrationCredentials'>, key: IntegrationCredentialKey): SharedCredential | null {
  const c = settings.integrationCredentials?.[key];
  return filled(c) ? c : null;
}

/** Cabeçalho Authorization: Basic quando há e-mail (Cloud), Bearer caso contrário (Server/Data Center). */
export function buildAuthorization(token: string, email?: string): string {
  return email?.trim() ? `Basic ${Buffer.from(`${email.trim()}:${token}`).toString('base64')}` : `Bearer ${token}`;
}

/** Jira sempre com Bearer (PAT do Data Center), como o agile-space-backend: o e-mail não entra no cabeçalho. */
export function buildJiraAuthorization(token: string): string {
  return `Bearer ${token}`;
}

/**
 * Fontes Jira com credencial resolvida: a própria da fonte vence; sem token, herda o cadastro único.
 * Sem nenhuma fonte, o cadastro único sozinho vira uma fonte "Jira" (sem projeto/JQL), útil para os módulos que só precisam acessar o Jira.
 */
export function resolveJiraSources(settings: Pick<AppSettings, 'jiraSources' | 'integrationCredentials'>): JiraSourceConfig[] {
  const shared = getSharedCredential(settings, 'jira');
  const own = settings.jiraSources ?? [];
  const resolved = own.map((s) => {
    if (!shared || s.authToken?.trim()) return s;
    return { ...s, baseUrl: s.baseUrl?.trim() || shared.baseUrl, authToken: shared.token, authEmail: shared.email };
  });
  if (shared && own.length === 0) {
    return [{ id: 'shared-jira', name: 'Jira', baseUrl: shared.baseUrl, authToken: shared.token, authEmail: shared.email, enabled: true }];
  }
  return resolved;
}

export function resolveConfluenceSources(settings: Pick<AppSettings, 'confluenceSources' | 'integrationCredentials'>): ConfluenceSourceConfig[] {
  const shared = getSharedCredential(settings, 'confluence');
  return (settings.confluenceSources ?? []).map((s) =>
    !shared || s.authToken?.trim() ? s : { ...s, baseUrl: s.baseUrl?.trim() || shared.baseUrl, authToken: shared.token, authEmail: shared.email }
  );
}
