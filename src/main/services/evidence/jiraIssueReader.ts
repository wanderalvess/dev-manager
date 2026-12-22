import { buildJiraAuthorization, resolveJiraSources } from '../../../shared/integrationCredentials';
import { normalizeJiraKey, zephyrKeyKind } from '../../../shared/evidenceTypes';
import { parseJiraIssue, type JiraIssueDetails } from '../../../shared/jiraIssueDetails';
import { describeJiraError, pickJiraSource } from '../../../shared/jiraToday';
import { isSafeUrl } from '../../utils/security';
import type { EvidenceServiceDeps } from './dependencies';

export type JiraIssueRead = { success: true; issue: JiraIssueDetails } | { success: false; error: string };

export function invalidKeyMessage(rawKey: string): string {
  const kind = zephyrKeyKind(rawKey);
  if (!kind) return 'Chave do Jira inválida (ex.: WT-123).';
  return `${rawKey.trim().toUpperCase()} é ${kind === 'case' ? 'um caso de teste' : 'um ciclo'} do Zephyr, não uma issue do Jira. Use "Publicar no Zephyr" para ele.`;
}

/** Só leitura: a issue com descrição, campos de texto, vínculos e comentários. */
export async function fetchJiraIssueDetails(deps: Pick<EvidenceServiceDeps, 'getSettings' | 'fetchImpl'>, rawKey: string): Promise<JiraIssueRead> {
  const issueKey = normalizeJiraKey(rawKey);
  if (!issueKey) return { success: false, error: invalidKeyMessage(rawKey) };
  const source = pickJiraSource(resolveJiraSources(deps.getSettings()));
  if (!source) return { success: false, error: 'Cadastre o token do Jira em Configurações › Integrações & Tokens.' };
  const baseUrl = source.baseUrl.trim().replace(/\/+$/, '');
  if (!isSafeUrl(baseUrl)) return { success: false, error: 'URL do Jira inválida.' };
  try {
    const res = await deps.fetchImpl(`${baseUrl}/rest/api/2/issue/${issueKey}?expand=names`, {
      headers: { Authorization: buildJiraAuthorization(source.authToken), Accept: 'application/json' }
    });
    if (res.status === 404) return { success: false, error: `Issue ${issueKey} não encontrada.` };
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return { success: true, issue: parseJiraIssue(issueKey, baseUrl, await res.json()) };
  } catch (err) {
    return { success: false, error: describeJiraError(err) };
  }
}
