import { getSharedCredential, resolveJiraSources } from './integrationCredentials';
import type { AppSettings } from './types';
import { resolveZephyrApiBase, ZEPHYR_SERVER_API } from './zephyrBaseUrl';

/** Origem (protocolo + servidor + porta) de um endereço, ou null se não for URL. */
export function urlOrigin(input: string | undefined): string | null {
  try {
    const { origin } = new URL((input ?? '').trim());
    return origin === 'null' ? null : origin;
  } catch {
    return null;
  }
}

/** Página do Jira Server/Data Center em que a pessoa cria o próprio token (PAT); null na nuvem ou sem URL válida. */
export function jiraTokenPageUrl(baseUrl: string | undefined): string | null {
  const origin = urlOrigin(baseUrl);
  if (!origin || !/^https?:/i.test(origin) || isCloud(origin)) return null;
  const site = resolveZephyrApiBase(baseUrl ?? '').slice(0, -ZEPHYR_SERVER_API.length);
  return `${site}/secure/ViewProfile.jspa?selectedTab=com.atlassian.pats.pats-plugin:jira-user-personal-access-tokens`;
}

export interface ZephyrAccess {
  base: string;
  /** Tokens a tentar, em ordem: o do Zephyr e, se for o mesmo servidor, o do Jira. */
  tokens: string[];
}

const isCloud = (origin: string | null) => !!origin && /(?:\.|\/\/)(?:atlassian\.net|smartbear\.com)$/i.test(origin);

/**
 * Endereço e tokens do Zephyr. No Jira da empresa (Server/Data Center) o Zephyr é um plugin dele: o token é o mesmo, então
 * o do Jira serve de reserva e, sem cadastro do Zephyr, basta o do Jira. O token do Jira só vai para o próprio servidor dele.
 */
export function resolveZephyrAccess(settings: Pick<AppSettings, 'integrationCredentials' | 'jiraSources'>): ZephyrAccess | null {
  const jira = resolveJiraSources(settings).filter((s) => s.enabled && s.authToken?.trim() && urlOrigin(s.baseUrl) && !isCloud(urlOrigin(s.baseUrl)));
  const typed = settings.integrationCredentials?.zephyr?.baseUrl?.trim();
  const address = typed || jira[0]?.baseUrl;
  if (!address) return null;
  const base = resolveZephyrApiBase(address);
  const origin = urlOrigin(base);
  const own = getSharedCredential(settings, 'zephyr')?.token.trim();
  const fromJira = origin ? jira.filter((s) => urlOrigin(s.baseUrl) === origin).map((s) => s.authToken.trim()) : [];
  const tokens = [...new Set([...(own ? [own] : []), ...fromJira])];
  return tokens.length > 0 ? { base, tokens } : null;
}
